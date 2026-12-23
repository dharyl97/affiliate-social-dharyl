import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireUser } from "@/lib/auth";

async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const { supabase, userId } = await requireUser();
  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("id", userId).maybeSingle(),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false),
  ]);

  return (
    <DashboardShell
      name={profile?.full_name || profile?.email || "Account"}
      unreadCount={count ?? 0}
    >
      {children}
    </DashboardShell>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AuthenticatedLayout>{children}</AuthenticatedLayout>;
}
