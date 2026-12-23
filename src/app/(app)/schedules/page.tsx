import Link from "next/link";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { CancelScheduleButton, ProcessQueueButton } from "@/components/schedules/schedule-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDateTime, isoToManilaLocalInput } from "@/lib/utils";
import type { ContentPost, FacebookGroup, FacebookPage, PostingSchedule } from "@/types/database";

function startOfWeek(date: Date) {
  const copy = new Date(date);
  const day = copy.getDay();
  copy.setDate(copy.getDate() - day);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export default async function SchedulesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  const view = params.view === "week" ? "week" : params.view === "day" ? "day" : "calendar";

  const [{ data: schedules }, { data: contents }, { data: pages }, { data: groups }] = await Promise.all([
    supabase
      .from("posting_schedules")
      .select("*, content_posts(title), facebook_pages(name)")
      .eq("user_id", userId)
      .order("scheduled_at", { ascending: true }),
    supabase.from("content_posts").select("*").eq("user_id", userId).in("status", ["approved", "scheduled"]),
    supabase.from("facebook_pages").select("*").eq("user_id", userId),
    supabase.from("facebook_groups").select("*").eq("user_id", userId),
  ]);

  const rows = (schedules ?? []) as Array<
    PostingSchedule & { content_posts: { title: string } | null; facebook_pages: { name: string } | null }
  >;

  const now = new Date();
  const weekStart = startOfWeek(now);
  const days = Array.from({ length: view === "day" ? 1 : 7 }, (_, index) => {
    const date = new Date(view === "day" ? now : weekStart);
    date.setDate((view === "day" ? now : weekStart).getDate() + index);
    return date;
  });

  return (
    <div>
      <PageHeader
        title="Schedules"
        description="Times are stored in UTC and displayed in Asia/Manila. Duplicate content, Page, and time combinations are blocked."
        actions={
          <>
            <Link href="/schedules?view=calendar" className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm">
              Calendar
            </Link>
            <Link href="/schedules?view=week" className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm">
              Weekly
            </Link>
            <Link href="/schedules?view=day" className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm">
              Daily
            </Link>
            <ProcessQueueButton />
          </>
        }
      />

      <Card className="mb-6">
        <h2 className="mb-4 text-base font-semibold">Create schedule</h2>
        <ScheduleForm
          contents={(contents ?? []) as ContentPost[]}
          pages={(pages ?? []) as FacebookPage[]}
          groups={(groups ?? []) as FacebookGroup[]}
          selectedGroupIds={[]}
        />
      </Card>

      <div className={`mb-6 grid gap-3 ${view === "day" ? "grid-cols-1" : "md:grid-cols-7"}`}>
        {days.map((day) => {
          const key = day.toISOString().slice(0, 10);
          const items = rows.filter((row) => isoToManilaLocalInput(row.scheduled_at).startsWith(
            new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(day),
          ));
          return (
            <Card key={key} className="min-h-32">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                {new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric" }).format(day)}
              </p>
              <div className="mt-3 space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="rounded-lg bg-zinc-50 p-2">
                    <p className="text-xs font-medium">{item.content_posts?.title ?? "Untitled"}</p>
                    <p className="text-[11px] text-zinc-500">{formatDateTime(item.scheduled_at)}</p>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No schedules yet" description="Approve content, then create a schedule for a Page." />
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <Card key={row.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{row.content_posts?.title ?? "Untitled"}</p>
                <p className="text-sm text-zinc-500">
                  {row.facebook_pages?.name ?? "Page"} · {formatDateTime(row.scheduled_at)} · {row.recurrence_rule}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge value={row.status} />
                {["scheduled", "failed"].includes(row.status) ? (
                  <>
                    <Link href={`/schedules/${row.id}`} className="text-sm font-medium text-teal-700">
                      Edit
                    </Link>
                    <CancelScheduleButton id={row.id} />
                  </>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
