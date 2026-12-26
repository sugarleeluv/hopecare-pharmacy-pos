import { getAuthenticatedUser } from "@/lib/auth";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function AdminPersetujuanResepPage() {
  const user = await getAuthenticatedUser("staff");
  return <AdminDashboardView initialTab="prescriptions" initialUser={user} />;
}
