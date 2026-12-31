import { prisma } from "@/lib/prisma";

export async function computeShiftCashBreakdown(
  branchId: string,
  openedAt: Date,
  closedAt: Date | null,
  openingCash: number
) {
  const endAt = closedAt ?? new Date();
  const lines = await prisma.journalLine.findMany({
    where: {
      account: { code: "1-101" },
      journalEntry: {
        branchId,
        date: { gte: openedAt, lte: endAt },
        status: { in: ["POSTED", "REVERSED"] },
        OR: [
          { referenceType: { in: ["SALE", "RETURN", "CREDIT_PAYMENT", "RESTOCK"] } },
          // Pembalik penjualan yang dibatalkan: uangnya kembali ke pelanggan
          {
            referenceType: "CORRECTION",
            correctedJournal: { is: { referenceType: "SALE" } },
          },
        ],
      },
    },
    include: {
      journalEntry: { select: { referenceType: true } },
    },
  });

  let cashSales = 0;
  let cashReturns = 0;
  let cashReceivablePayments = 0;
  let cashRestocks = 0;
  let cashCancellations = 0;

  for (const line of lines) {
    const refType = line.journalEntry.referenceType;
    if (refType === "SALE") {
      cashSales += line.debit;
    } else if (refType === "RETURN") {
      cashReturns += line.credit;
    } else if (refType === "CREDIT_PAYMENT") {
      cashReceivablePayments += line.debit;
    } else if (refType === "RESTOCK") {
      cashRestocks += line.credit;
    } else if (refType === "CORRECTION") {
      cashCancellations += line.credit - line.debit;
    }
  }

  const expectedCash =
    openingCash +
    cashSales -
    cashReturns +
    cashReceivablePayments -
    cashRestocks -
    cashCancellations;

  return {
    openingCash,
    cashSales,
    cashReturns,
    cashReceivablePayments,
    cashRestocks,
    cashCancellations,
    expectedCash,
  };
}
