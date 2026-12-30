import type { Metadata } from "next";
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
  return <AdminDashboardView initialTab="overview" initialUser={user} />;
}
