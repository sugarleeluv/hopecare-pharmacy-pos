import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview Pendapatan Cabang | HopeCare Portal Internal",
  description:
    "Pantau kinerja, proporsi, dan pertumbuhan pendapatan lintas cabang HopeCare Apotek secara dinamis.",
};

export default async function OwnerOverviewPage() {
  const user = await getAuthenticatedUser("staff");
  if (!user) {
    redirect("/staff/login?next=/owner/overview");
  }
  if (user.role !== "super_admin" && user.role !== "accounting_staff") {
    redirect("/admin");
  }
  return <AdminDashboardView initialTab="overview" initialUser={user} />;
}
