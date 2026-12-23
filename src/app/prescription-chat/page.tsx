import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { PrescriptionChatPageView } from "@/components/chat/PrescriptionChatPageView";

export const dynamic = "force-dynamic";

export default async function PrescriptionChatPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?callbackUrl=/prescription-chat");
  }

  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#F4F9FC] py-16 px-4 flex items-center justify-center text-xs text-[#475569]">
          Memuat ruang chat apoteker...
        </main>
      }
    >
      <PrescriptionChatPageView />
    </Suspense>
  );
}
