import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { getDashboardStats } from "@/lib/queries";
import { formatDateTime } from "@/lib/utils";

export default async function DashboardPage() {
  const { supabase, userId } = await requireUser();
  const stats = await getDashboardStats(userId);

  const [{ data: upcoming }, { data: recentLogs }, { data: recentNotifications }] = await Promise.all([
    supabase
      .from("posting_schedules")
      .select("id, scheduled_at, status, content_posts(title), facebook_pages(name)")
      .eq("user_id", userId)
      .eq("status", "scheduled")
      .order("scheduled_at", { ascending: true })
      .limit(6),
    supabase
      .from("posting_logs")
      .select("id, content_title, status, publishing_method, created_at, facebook_page_name")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("notifications")
      .select("id, title, body, created_at, type")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const cards = [
    { label: "Facebook Accounts", value: stats.facebookAccounts },
    { label: "Connected Pages", value: stats.facebookPages },
    { label: "Affiliate Products", value: stats.affiliateProducts },
    { label: "Scheduled Posts", value: stats.scheduledPosts },
    { label: "Published Posts", value: stats.publishedPosts },
    { label: "Failed Posts", value: stats.failedPosts },
    { label: "Pending Manual Shares", value: stats.pendingManualShares },
  ];

  const published = stats.publishedPosts;
  const failed = stats.failedPosts;
  const totalOutcomes = published + failed;
  const successRate = totalOutcomes === 0 ? 0 : Math.round((published / totalOutcomes) * 100);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Live totals from your Supabase records. Facebook Group shares stay manual because Meta discontinued the Groups API."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <p className="text-sm text-zinc-500">{card.label}</p>
            <p className="mt-2 text-3xl font-semibold">{card.value}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card>
          <h2 className="text-base font-semibold">Posting performance</h2>
          <p className="mt-1 text-sm text-zinc-500">Based on Page API publishing logs.</p>
          <p className="mt-6 text-4xl font-semibold">{successRate}%</p>
          <p className="mt-2 text-sm text-zinc-500">
            {published} successful · {failed} failed
          </p>
        </Card>
        <Card className="xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Upcoming scheduled posts</h2>
            <Link href="/schedules" className="text-sm font-medium text-teal-700">
              View calendar
            </Link>
          </div>
          <div className="space-y-3">
            {(upcoming ?? []).length === 0 ? (
              <p className="text-sm text-zinc-500">No upcoming schedules yet.</p>
            ) : (
              upcoming?.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-3">
                  <div>
                    <p className="text-sm font-medium">
                      {(item.content_posts as { title?: string } | null)?.title ?? "Untitled"}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {(item.facebook_pages as { name?: string } | null)?.name ?? "Page"} · {formatDateTime(item.scheduled_at)}
                    </p>
                  </div>
                  <Badge value={item.status} />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-semibold">Recent publishing activity</h2>
          <div className="space-y-3">
            {(recentLogs ?? []).length === 0 ? (
              <p className="text-sm text-zinc-500">No publishing activity yet.</p>
            ) : (
              recentLogs?.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{log.content_title ?? "Untitled"}</p>
                    <p className="text-xs text-zinc-500">
                      {log.facebook_page_name ?? "Page"} · {formatDateTime(log.created_at)}
                    </p>
                  </div>
                  <Badge value={log.status} />
                </div>
              ))
            )}
          </div>
        </Card>
        <Card>
          <h2 className="mb-4 text-base font-semibold">Recent notifications</h2>
          <div className="space-y-3">
            {(recentNotifications ?? []).length === 0 ? (
              <p className="text-sm text-zinc-500">No notifications yet.</p>
            ) : (
              recentNotifications?.map((item) => (
                <div key={item.id}>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-zinc-500">{item.body}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
