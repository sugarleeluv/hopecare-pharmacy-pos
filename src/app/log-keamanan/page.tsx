import { getAuthenticatedUser } from "@/lib/auth";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function SecurityLogsPage() {
  const user = await getAuthenticatedUser("staff");
  return <AdminDashboardView initialTab="security-logs" initialUser={user} />;
}
