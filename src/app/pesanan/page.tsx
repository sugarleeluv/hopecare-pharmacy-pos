import React, { Suspense } from "react";
import { OrderTrackingView } from "@/components/orders/OrderTrackingView";

export default function PesananPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-softblue/60 py-16 text-center text-xs text-slate-500">
          Memuat halaman pelacakan pesanan...
        </main>
      }
    >
      <OrderTrackingView />
    </Suspense>
  );
}
