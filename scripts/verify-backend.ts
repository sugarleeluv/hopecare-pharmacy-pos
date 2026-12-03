import { NextRequest } from "next/server";
import { GET as getBranches } from "@/app/api/branches/route";
import { PATCH as patchBranch } from "@/app/api/branches/[id]/route";
import { GET as getProducts } from "@/app/api/products/route";
import { GET as getInventories } from "@/app/api/inventories/route";
import { POST as postRestock } from "@/app/api/inventories/restock/route";
import { GET as getTransactions, POST as postTransaction } from "@/app/api/transactions/route";
import { PATCH as patchTransaction } from "@/app/api/transactions/[id]/route";
import { GET as getConsultations, POST as postConsultation } from "@/app/api/consultations/route";
import { PATCH as patchConsultation } from "@/app/api/consultations/[id]/route";
import { POST as postMessage } from "@/app/api/consultations/[id]/messages/route";
import { GET as getAccountingReports } from "@/app/api/accounting/reports/route";
import { POST as postExpense } from "@/app/api/accounting/expenses/route";

function makeReq(url: string, method = "GET", body?: unknown) {
  return new NextRequest(`http://localhost:3000${url}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function run() {
  // 1. Branches
  const bRes = await getBranches();
  const bJson = await bRes.json();
  if (bRes.status !== 200 || bJson.branches.length !== 3) {
    throw new Error("Expected 3 branches");
  }
  const smg = bJson.branches.find((b: { code: string }) => b.code === "SMG");
  const bym = bJson.branches.find((b: { code: string }) => b.code === "BYM");
  console.log("[PASS] GET /api/branches -> 3 branches:", bJson.branches.map((b: { code: string }) => b.code).join(", "));

  // 2. Products & Smart Symptom Search
  const pRes = await getProducts(makeReq(`/api/products?branchId=${smg.id}`));
  const pJson = await pRes.json();
  if (pRes.status !== 200 || pJson.products.length !== 18) {
    throw new Error(`Expected 18 products, got ${pJson.products?.length}`);
  }
  const demamRes = await getProducts(makeReq(`/api/products?branchId=${smg.id}&symptom=demam`));
  const demamJson = await demamRes.json();
  console.log(`[PASS] GET /api/products -> 18 products seeded, ${demamJson.products.length} match symptom 'demam'`);

  const pct = pJson.products.find((p: { sku: string }) => p.sku === "PCT-500MG-01");
  const stockBefore = pct.stockQty;

  // 3. Toggle Branch Closed -> Block Instant Courier, Allow Scheduled Order
  await patchBranch(makeReq(`/api/branches/${smg.id}`, "PATCH", { isCurrentlyOpen: false }), {
    params: Promise.resolve({ id: smg.id }),
  });

  const closedInstantRes = await postTransaction(
    makeReq("/api/transactions", "POST", {
      branchId: smg.id,
      customerName: "Tester Closed",
      channel: "web_online",
      deliveryMethod: "instant_courier",
      paymentMethod: "qris",
      items: [{ productId: pct.id, qty: 1 }],
    })
  );
  if (closedInstantRes.status !== 400) throw new Error("Closed branch should block instant_courier");
  console.log("[PASS] Non-24h Guard -> Closed branch blocks instant_courier (400)");

  const closedSchedRes = await postTransaction(
    makeReq("/api/transactions", "POST", {
      branchId: smg.id,
      customerName: "Tester Scheduled",
      channel: "web_online",
      deliveryMethod: "scheduled",
      paymentMethod: "e_wallet",
      items: [{ productId: pct.id, qty: 1 }],
    })
  );
  const closedSchedJson = await closedSchedRes.json();
  if (closedSchedRes.status !== 201 || closedSchedJson.transaction.status !== "scheduled_next_day") {
    throw new Error("Expected scheduled_next_day order when closed");
  }
  console.log("[PASS] Non-24h Scheduled Order ->", closedSchedJson.transaction.invoiceNumber, "status:", closedSchedJson.transaction.status);

  // Re-open branch
  await patchBranch(makeReq(`/api/branches/${smg.id}`, "PATCH", { isCurrentlyOpen: true }), {
    params: Promise.resolve({ id: smg.id }),
  });

  // 4. Stock guard (Qty_order > Qty_branch_stock) & cash_counter guard
  const overRes = await postTransaction(
    makeReq("/api/transactions", "POST", {
      branchId: smg.id,
      customerName: "Overstock",
      channel: "web_online",
      deliveryMethod: "pickup_store",
      paymentMethod: "qris",
      items: [{ productId: pct.id, qty: stockBefore + 50 }],
    })
  );
  if (overRes.status !== 400) throw new Error("Expected 400 for overstock");
  console.log("[PASS] Stock Guard -> Blocks qty > branch_stock (400)");

  const badCashCounter = await postTransaction(
    makeReq("/api/transactions", "POST", {
      branchId: smg.id,
      customerName: "Bad Pay",
      channel: "web_online",
      deliveryMethod: "instant_courier",
      paymentMethod: "cash_counter",
      items: [{ productId: pct.id, qty: 1 }],
    })
  );
  if (badCashCounter.status !== 400) throw new Error("Expected 400 for cash_counter with instant_courier");
  console.log("[PASS] Payment Guard -> Blocks cash_counter unless Click & Collect (400)");

  // 5. POS Offline Sale (Tunai) + Auto-Journaling (4 lines: Dr 1-101, Cr 4-101, Dr 5-101, Cr 1-103)
  const posRes = await postTransaction(
    makeReq("/api/transactions", "POST", {
      branchId: smg.id,
      customerName: "Walk-In Customer",
      channel: "pos_offline",
      deliveryMethod: "walk_in",
      paymentMethod: "cash_pos",
      discount: 500,
      cashReceived: 20000,
      items: [{ productId: pct.id, qty: 2 }],
    })
  );
  const posJson = await posRes.json();
  if (posRes.status !== 201 || posJson.journalsCount !== 4 || posJson.transaction.changeAmount !== 3500) {
    throw new Error("POS transaction mismatch: " + JSON.stringify(posJson));
  }
  console.log("[PASS] POST /api/transactions (POS Tunai) ->", posJson.transaction.invoiceNumber, "change:", posJson.transaction.changeAmount, "journals:", posJson.journalsCount);

  // 6. Update Web Queue status
  const txListRes = await getTransactions(makeReq(`/api/transactions?branchId=${smg.id}&channel=web_online`));
  const txListJson = await txListRes.json();
  const firstWebTx = txListJson.transactions[0];
  const updRes = await patchTransaction(
    makeReq(`/api/transactions/${firstWebTx.id}`, "PATCH", { status: "preparing" }),
    { params: Promise.resolve({ id: firstWebTx.id }) }
  );
  if (updRes.status !== 200) throw new Error("Failed updating web queue status");
  console.log("[PASS] PATCH /api/transactions/[id] -> Updated", firstWebTx.invoiceNumber, "to preparing");

  // 7. Restock PBF (Kredit / Utang Dagang 2-101)
  const invBefore = await (await getInventories(makeReq(`/api/inventories?branchId=${smg.id}`))).json();
  const restockRes = await postRestock(
    makeReq("/api/inventories/restock", "POST", {
      branchId: smg.id,
      productId: pct.id,
      qty: 15,
      buyPriceHpp: 5500,
      supplierName: "PBF Kimia Farma Trading",
      paymentMethod: "utang",
    })
  );
  const restockJson = await restockRes.json();
  if (restockRes.status !== 201) throw new Error("Restock failed");
  console.log("[PASS] POST /api/inventories/restock (Kredit 2-101) ->", restockJson.journalRef, "initial lowStock SKU:", invBefore.kpi.lowStockCount);

  // 8. Operational Expense (6-101)
  const expRes = await postExpense(
    makeReq("/api/accounting/expenses", "POST", {
      branchId: smg.id,
      category: "Listrik & Air Cabang",
      amount: 150000,
      paymentSource: "bank",
    })
  );
  const expJson = await expRes.json();
  if (expRes.status !== 201) throw new Error("Expense failed");
  console.log("[PASS] POST /api/accounting/expenses (6-101) ->", expJson.journalRef);

  // 9. Accounting Reports: SMG, BYM, and Consolidated ALL
  const repSmg = await (await getAccountingReports(makeReq(`/api/accounting/reports?branchId=${smg.id}`))).json();
  const repBym = await (await getAccountingReports(makeReq(`/api/accounting/reports?branchId=${bym.id}`))).json();
  const repAll = await (await getAccountingReports(makeReq(`/api/accounting/reports?branchId=all`))).json();

  if (!repSmg.trialBalance.isBalanced || !repBym.trialBalance.isBalanced || !repAll.trialBalance.isBalanced) {
    throw new Error("Accounting trial balance NOT balanced!");
  }
  if (repSmg.balanceSummary.accountsPayable !== 15 * 5500) {
    throw new Error("Expected Utang Dagang 82500 on SMG");
  }
  console.log("[PASS] GET /api/accounting/reports -> SMG Balanced:", repSmg.trialBalance.isBalanced, "| Revenue:", repSmg.profitAndLoss.revenue, "| GrossProfit:", repSmg.profitAndLoss.grossProfit, "| NetProfit:", repSmg.profitAndLoss.netProfit, "| Utang:", repSmg.balanceSummary.accountsPayable);
  console.log("[PASS] GET /api/accounting/reports -> ALL Balanced:", repAll.trialBalance.isBalanced, "| Consolidated Inventory Valuation:", repAll.balanceSummary.inventoryValuation);

  // 10. Hybrid Chatbot + Handover + Approve Rx
  const cNewRes = await postConsultation(
    makeReq("/api/consultations", "POST", {
      branchId: smg.id,
      customerName: "Ibu Ani",
      mode: "chatbot",
    })
  );
  const cNewJson = await cNewRes.json();
  const cid = cNewJson.consultation.id;

  const aiReplyRes = await postMessage(
    makeReq(`/api/consultations/${cid}/messages`, "POST", {
      sender: "user",
      content: "Saya sedang demam dan sakit kepala",
    }),
    { params: Promise.resolve({ id: cid }) }
  );
  const aiReplyJson = await aiReplyRes.json();
  if (!aiReplyJson.aiRecommendedProducts?.length) throw new Error("Expected AI recommendations");

  const escRes = await patchConsultation(
    makeReq(`/api/consultations/${cid}`, "PATCH", { action: "escalate" }),
    { params: Promise.resolve({ id: cid }) }
  );
  const escJson = await escRes.json();
  if (escJson.consultation.mode !== "pharmacist_live") throw new Error("Escalation failed");

  const allConsults = await (await getConsultations(makeReq(`/api/consultations?branchId=${smg.id}`))).json();
  console.log("[PASS] Hybrid Chatbot & Handover -> AI recs:", aiReplyJson.aiRecommendedProducts.map((p: { name: string }) => p.name).join(", "), "| Total SMG sessions:", allConsults.consultations.length);
}

run().catch((e) => {
  console.error("[FAIL]", e);
  process.exit(1);
});
