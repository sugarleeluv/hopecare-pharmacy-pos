import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { isStaffRole } from "@/lib/session-token";

export const dynamic = "force-dynamic";

export default async function LacakPesananPage({
  searchParams,
}: {
  searchParams: Promise<{ invoice?: string }>;
}) {
  const params = await searchParams;
  const invoice = params.invoice?.trim();
  const user = await getAuthenticatedUser();

  if (user && !isStaffRole(user.role)) {
    const qs = new URLSearchParams({ tab: "orders" });
    if (invoice) qs.set("invoice", invoice);
    redirect(`/profile?${qs.toString()}`);
  }

  redirect(
    invoice ? `/pesanan?invoice=${encodeURIComponent(invoice)}` : "/pesanan"
  );
}
