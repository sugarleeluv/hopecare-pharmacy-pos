import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { recordSalesReturnJournal, recordStockMovement } from "@/lib/accounting";

const returnSchema = z.object({
  transactionId: z.string().min(1),
  reason: z.string().min(3, "Alasan retur wajib diisi minimal 3 karakter"),
  items: z
    .array(
      z.object({
        transactionItemId: z.string().min(1),
        qty: z.number().int().positive("Kuantitas retur minimal 1"),
      })
    )
    .min(1, "Minimal 1 item untuk diretur"),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = returnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data retur penjualan tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { transactionId, reason, items } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.findUnique({
        where: { id: transactionId },
        include: {
          branch: { select: { id: true, code: true } },
          items: true,
          salesReturns: { include: { items: true } },
          receivable: true,
        },
      });

      if (!transaction) {
        throw new Error("NOT_FOUND:Transaksi tidak ditemukan.");
      }

      const branchErr = assertBranchAccess(session, transaction.branchId);
      if (branchErr) {
        throw new Error("FORBIDDEN:Anda tidak berwenang melakukan retur untuk cabang ini.");
      }

      if (
        !["COMPLETED", "completed", "PARTIAL_RETURN"].includes(transaction.status)
      ) {
        throw new Error(
          `RETURN_ERROR:Transaksi berstatus ${transaction.status} tidak dapat diretur.`
        );
      }

      // Sum already returned quantities per transactionItemId
      const alreadyReturnedMap = new Map<string, number>();
      for (const prevReturn of transaction.salesReturns) {
        for (const ri of prevReturn.items) {
          alreadyReturnedMap.set(
            ri.transactionItemId,
            (alreadyReturnedMap.get(ri.transactionItemId) ?? 0) + ri.qty
          );
        }
      }

      // Aggregate requested return qty per itemId
      const requestedMap = new Map<string, number>();
      for (const reqItem of items) {
        requestedMap.set(
          reqItem.transactionItemId,
          (requestedMap.get(reqItem.transactionItemId) ?? 0) + reqItem.qty
        );
      }

      const itemById = new Map(transaction.items.map((ti) => [ti.id, ti]));
      let grossReturn = 0;
      let cogsReversed = 0;

      const returnItemsToCreate: Array<{
        transactionItemId: string;
        productId: string;
        qty: number;
        unitRefundPrice: number;
        unitCost: number;
        lineRefundAmount: number;
        lineCogsReversed: number;
      }> = [];

      for (const [txItemId, reqQty] of requestedMap.entries()) {
        const orig = itemById.get(txItemId);
        if (!orig) {
          throw new Error("RETURN_ERROR:Item transaksi tidak ditemukan.");
        }
        const alreadyReturned = alreadyReturnedMap.get(txItemId) ?? 0;
        const remainingReturnable = orig.qty - alreadyReturned;
        if (reqQty > remainingReturnable) {
          throw new Error(
            `RETURN_ERROR:Kuantitas retur ${orig.productName} melebihi sisa yang dapat diretur (${remainingReturnable}).`
          );
        }

        const unitCost = orig.unitCost > 0 ? orig.unitCost : orig.unitBuyHpp;
        const lineGross = orig.unitSellPrice * reqQty;
        const lineCogs = unitCost * reqQty;

        grossReturn += lineGross;
        cogsReversed += lineCogs;

        returnItemsToCreate.push({
          transactionItemId: orig.id,
          productId: orig.productId,
          qty: reqQty,
          unitRefundPrice: orig.unitSellPrice,
          unitCost,
          lineRefundAmount: lineGross,
          lineCogsReversed: lineCogs,
        });
      }

      // Check whether after this return, ALL items are fully returned
      let allFullyReturned = true;
      for (const orig of transaction.items) {
        const prev = alreadyReturnedMap.get(orig.id) ?? 0;
        const nowQty = requestedMap.get(orig.id) ?? 0;
        if (prev + nowQty < orig.qty) {
          allFullyReturned = false;
          break;
        }
      }

      const txDiscount =
        transaction.discountAmount > 0 ? transaction.discountAmount : transaction.discount;

      let returnNetAmount = grossReturn;
      let taxReversed = 0;

      if (allFullyReturned && transaction.salesReturns.length === 0) {
        returnNetAmount = Math.max(0, transaction.subtotal - txDiscount);
        taxReversed = transaction.taxAmount;
      } else {
        const discountShare =
          transaction.subtotal > 0
            ? Math.round((txDiscount * grossReturn) / transaction.subtotal)
            : 0;
        returnNetAmount = Math.max(0, grossReturn - discountShare);
        const origDpp = Math.max(1, transaction.subtotal - txDiscount);
        taxReversed =
          transaction.taxAmount > 0
            ? Math.round((transaction.taxAmount * returnNetAmount) / origDpp)
            : 0;
      }

      const refundAmount = returnNetAmount + taxReversed;
      const returnNumber = `RTR-${transaction.branch.code}-${Date.now()
        .toString(36)
        .toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

      // Create SalesReturn record first
      const salesReturn = await tx.salesReturn.create({
        data: {
          returnNumber,
          transactionId: transaction.id,
          branchId: transaction.branchId,
          reason: reason.trim(),
          returnNetAmount,
          taxReversed,
          refundAmount,
          cogsReversed,
          createdBy: session.name,
          items: { create: returnItemsToCreate },
        },
        include: { items: true },
      });

      // Restore branch inventory + record StockMovement (RETURN)
      for (const ri of returnItemsToCreate) {
        await recordStockMovement(tx, {
          branchId: transaction.branchId,
          productId: ri.productId,
          type: "RETURN",
          qtyIn: ri.qty,
          unitCost: ri.unitCost,
          referenceId: returnNumber,
          notes: `Retur (${transaction.invoiceNumber}): ${reason.trim()}`,
        });
      }

      // Post reversing sales return journal (checks assertPeriodOpen)
      const journal = await recordSalesReturnJournal(tx, {
        entryNumber: returnNumber,
        date: new Date(),
        branchId: transaction.branchId,
        salesReturnId: salesReturn.id,
        transactionId: transaction.id,
        paymentMethod: transaction.paymentMethod,
        returnNetAmount,
        taxReversed,
        refundAmount,
        cogsReversed,
        reason: reason.trim(),
        createdBy: session.name,
      });

      const updatedReturn = await tx.salesReturn.update({
        where: { id: salesReturn.id },
        data: { journalEntryId: journal.id },
        include: { items: true },
      });

      const nextTxStatus = allFullyReturned ? "RETURNED" : "PARTIAL_RETURN";
      const updatedTransaction = await tx.transaction.update({
        where: { id: transaction.id },
        data: { status: nextTxStatus },
      });

      // If original transaction was CREDIT, adjust receivable balance
      if (transaction.receivable) {
        const nextTotal = Math.max(0, transaction.receivable.totalAmount - refundAmount);
        const nextRecStatus =
          nextTotal <= transaction.receivable.paidAmount
            ? "PAID"
            : transaction.receivable.paidAmount > 0
            ? "PARTIAL"
            : "UNPAID";
        await tx.receivable.update({
          where: { id: transaction.receivable.id },
          data: {
            totalAmount: nextTotal,
            status: nextRecStatus,
          },
        });
      }

      return { salesReturn: updatedReturn, transaction: updatedTransaction, journal };
    },
    { maxWait: 15000, timeout: 30000 }
    );

    return NextResponse.json(
      {
        message: `Retur penjualan ${result.salesReturn.returnNumber} berhasil diproses.`,
        ...result,
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice("NOT_FOUND:".length) }, { status: 404 });
    }
    if (msg.startsWith("FORBIDDEN:")) {
      return NextResponse.json({ error: msg.slice("FORBIDDEN:".length) }, { status: 403 });
    }
    if (
      msg.startsWith("RETURN_ERROR:") ||
      msg.startsWith("PERIOD_CLOSED:") ||
      msg.startsWith("STOCK_ERROR:") ||
      msg.startsWith("JOURNAL_")
    ) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/admin/returns error:", error);
    return NextResponse.json(
      { error: "Gagal memproses retur penjualan" },
      { status: 500 }
    );
  }
}
