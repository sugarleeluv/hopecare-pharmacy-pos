import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { canAccessReports } from "@/lib/session-token";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";
import { ReportAccessDenied } from "@/components/admin/ReportAccessDenied";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const staffUser = await getAuthenticatedUser("staff");
  const user = staffUser ?? (await getAuthenticatedUser("customer"));
  if (!user) {
    redirect("/login?callbackUrl=/admin/reports");
  }

  if (!canAccessReports(user.role)) {
    return <ReportAccessDenied role={user.role} />;
  }

  return <AdminDashboardView initialTab="accounting" initialUser={user} />;
}
