import { getAuthenticatedUser } from "@/lib/auth";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getAuthenticatedUser("staff");
  return <AdminDashboardView initialUser={user} />;
}
