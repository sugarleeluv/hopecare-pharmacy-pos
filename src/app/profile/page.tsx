import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { isStaffRole } from "@/lib/session-token";
import { CustomerProfileView } from "@/components/profile/CustomerProfileView";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?callbackUrl=/profile");
  }

  if (isStaffRole(user.role)) {
    redirect("/admin");
  }

  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#F4F9FC] py-16 px-4 flex items-center justify-center text-xs text-[#475569]">
          Memuat profil akun...
        </main>
      }
    >
      <CustomerProfileView />
    </Suspense>
  );
}
