import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  postRestockPerpetualJournals,
  recordStockMovement,
} from "@/lib/accounting";
import { generateJournalRef } from "@/lib/format";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const restockSchema = z.object({
  branchId: z.string().min(1),
  productId: z.string().min(1),
  qty: z.number().int().positive("Jumlah restock harus lebih dari 0"),
  buyPriceHpp: z.number().int().positive("Harga beli HPP harus lebih dari 0"),
  sellPrice: z.number().int().positive().optional(),
  batchNo: z.string().min(2).optional(),
  expiredDate: z.string().min(4).optional(),
  partnerId: z.string().optional().nullable(),
  supplierName: z.string().min(2).default("PBF Kimia Farma Trading"),
  paymentMethod: z.enum(["kas", "bank", "utang"]),
});

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "cashier_admin",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = restockSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data restock tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      branchId,
      productId,
      qty,
      buyPriceHpp,
      sellPrice,
      batchNo,
      expiredDate,
      partnerId,
      supplierName,
      paymentMethod,
    } = parsed.data;

    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

    if (session.role === "cashier_admin" && paymentMethod === "bank") {
      return NextResponse.json(
        {
          error:
            "Akses ditolak (Segregation of Duties): Kasir cabang tidak dapat membayar restock lewat Transfer Bank. Gunakan Kas Laci atau Utang PBF.",
        },
        { status: 403 }
      );
    }

    const [branch, product, partner] = await Promise.all([
      prisma.branch.findUnique({ where: { id: branchId } }),
      prisma.product.findUnique({ where: { id: productId } }),
      partnerId
        ? prisma.partner.findFirst({
            where: { id: partnerId, type: "SUPPLIER", isActive: true },
          })
        : Promise.resolve(null),
    ]);

    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }
    if (!product) {
      return NextResponse.json({ error: "Produk obat tidak ditemukan" }, { status: 404 });
    }

    const resolvedSupplierName = partner?.name || supplierName;
    const resolvedDueDate =
      paymentMethod === "utang"
        ? new Date(Date.now() + (partner?.defaultDueDays ?? 30) * 86400_000)
        : null;

    const totalCost = qty * buyPriceHpp;
    const journalRef = generateJournalRef("PBF", branch.code);

    const result = await prisma.$transaction(
      async (tx) => {
        const existingInv = await tx.branchInventory.findUnique({
          where: { branchId_productId: { branchId, productId } },
        });

        let updatedInv;
        if (existingInv) {
          const totalUnits = existingInv.stockQty + qty;
          const newAvgHpp =
            totalUnits > 0
              ? Math.round(
                  (existingInv.stockQty * existingInv.buyPriceHpp + qty * buyPriceHpp) /
                    totalUnits
                )
              : buyPriceHpp;

          if (
            session.role === "cashier_admin" &&
            sellPrice !== undefined &&
            sellPrice !== existingInv.sellPrice
          ) {
            throw new Error(
              "FORBIDDEN_ERROR:Akses ditolak (Segregation of Duties): Kasir cabang tidak berwenang mengubah harga jual."
            );
          }

          updatedInv = await tx.branchInventory.update({
            where: { id: existingInv.id },
            data: {
              stockQty: { increment: qty },
              buyPriceHpp: newAvgHpp,
              sellPrice:
                session.role === "cashier_admin"
                  ? existingInv.sellPrice
                  : sellPrice ?? existingInv.sellPrice,
              batchNo: batchNo ?? existingInv.batchNo,
              expiredDate: expiredDate ?? existingInv.expiredDate,
            },
          });
        } else {
          updatedInv = await tx.branchInventory.create({
            data: {
              branchId,
              productId,
              stockQty: qty,
              buyPriceHpp,
              sellPrice: sellPrice ?? Math.round(buyPriceHpp * 1.35),
              batchNo: batchNo ?? `${product.sku.slice(0, 4)}-NEW`,
              expiredDate: expiredDate ?? "2028-12",
            },
          });
        }

        const journals = await postRestockPerpetualJournals(tx, {
          journalRef,
          branchId,
          paymentMethod,
          totalCost,
          productName: product.name,
          qty,
          supplierName: resolvedSupplierName,
          createdBy: session.name,
          createdById: session.userId,
        });

        await recordStockMovement(tx, {
          branchId,
          productId,
          type: "RESTOCK",
          qtyIn: qty,
          unitCost: buyPriceHpp,
          referenceId: journalRef,
          notes: `Restock PBF: ${resolvedSupplierName}`,
          skipInventoryUpdate: true,
        });

        const vendorPurchase = await tx.vendorPurchase.create({
          data: {
            purchaseRef: journalRef,
            branchId,
            productId,
            partnerId: partner?.id ?? null,
            supplierName: resolvedSupplierName,
            batchNo: batchNo ?? updatedInv.batchNo,
            expiredDate: expiredDate ?? updatedInv.expiredDate,
            qty,
            unitBuyPrice: buyPriceHpp,
            totalCost,
            paymentMethod,
            paidAmount: paymentMethod === "utang" ? 0 : totalCost,
            paymentStatus: paymentMethod === "utang" ? "UNPAID" : "PAID",
            dueDate: resolvedDueDate,
            refundStatus: "NONE",
            createdBy: session.name,
            createdById: session.userId,
          },
        });

        return {
          inventory: updatedInv,
          stockBefore: existingInv?.stockQty ?? 0,
          journals,
          vendorPurchase,
        };
      },
      { maxWait: 15000, timeout: 30000 }
    );

    void recordSecurityLogServer(
      {
        module: "Inventori",
        action: `Restock Stok ${product.name} (+${qty})`,
        severity: "info",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          journalRef,
          produk: product.name,
          cabang: branch.shortName,
          stokSebelum: result.stockBefore,
          stokSesudah: result.inventory.stockQty,
          supplier: resolvedSupplierName,
          totalHpp: totalCost,
          metodeBayar: paymentMethod,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Restock ${qty} unit ${product.name} berhasil dicatat dengan Auto-Jurnal (${journalRef})`,
        journalRef,
        totalCost,
        inventory: result.inventory,
        journals: result.journals,
        vendorPurchase: result.vendorPurchase,
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("FORBIDDEN_ERROR:")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 403 }
      );
    }
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/inventories/restock error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi restock stok PBF" },
      { status: 500 }
    );
  }
}
