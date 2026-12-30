import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log Keamanan & Aktivitas | HopeCare Portal Internal",
};

export default async function SecurityLogsPage() {
  const user = await getAuthenticatedUser("staff");
  if (!user) {
    redirect("/staff/login?next=/log-keamanan");
  }
  if (user.role !== "super_admin") {
    redirect("/admin");
  }
  return <AdminDashboardView initialTab="security-logs" initialUser={user} />;
}
