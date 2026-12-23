import Link from "next/link";
import { ScheduleBoard, type ScheduleBoardAccount } from "@/components/schedules/schedule-board";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { ProcessQueueButton } from "@/components/schedules/schedule-actions";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDateTime, isoToManilaLocalInput } from "@/lib/utils";
import type { AffiliateProduct, FacebookAccount, FacebookGroup, FacebookPage, PostingSchedule } from "@/types/database";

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
  searchParams: Promise<{ view?: string; product?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  const view = params.view === "week" ? "week" : params.view === "day" ? "day" : "calendar";

  const [{ data: schedules }, { data: products }, { data: pages }, { data: groups }, { data: accounts }] = await Promise.all([
    supabase
      .from("posting_schedules")
      .select("*, content_posts(title), facebook_pages(name, picture_url, facebook_account_id)")
      .eq("user_id", userId)
      .neq("status", "cancelled")
      .order("scheduled_at", { ascending: true }),
    supabase.from("affiliate_products").select("*").eq("user_id", userId).eq("status", "active").order("created_at", { ascending: false }),
    supabase.from("facebook_pages").select("*").eq("user_id", userId),
    supabase.from("facebook_groups").select("*").eq("user_id", userId),
    supabase.from("facebook_accounts").select("id, name, picture_url, status").eq("user_id", userId),
  ]);

  const rows = (schedules ?? []) as Array<
    PostingSchedule & {
      content_posts: { title: string } | null;
      facebook_pages: { name: string; picture_url: string | null; facebook_account_id: string } | null;
    }
  >;
  const pageRows = (pages ?? []) as FacebookPage[];
  const accountRows = (accounts ?? []) as Array<Pick<FacebookAccount, "id" | "name" | "picture_url" | "status">>;
  const accountName = new Map(accountRows.map((account) => [account.id, account.name]));
  const pagesWithAccount = pageRows.map((page) => ({
    ...page,
    accountName: accountName.get(page.facebook_account_id),
  }));

  const boardAccounts: ScheduleBoardAccount[] = [];
  for (const row of rows) {
    const pageId = row.facebook_page_id;
    const page = pageRows.find((item) => item.id === pageId);
    const accountId = page?.facebook_account_id ?? row.facebook_pages?.facebook_account_id ?? "unknown";
    const account = accountRows.find((item) => item.id === accountId);
    let accountGroup = boardAccounts.find((item) => item.id === accountId);
    if (!accountGroup) {
      accountGroup = {
        id: accountId,
        name: account?.name ?? "Facebook account",
        pictureUrl: account?.picture_url ?? null,
        pages: [],
      };
      boardAccounts.push(accountGroup);
    }

    let pageGroup = accountGroup.pages.find((item) => item.id === pageId);
    if (!pageGroup) {
      pageGroup = {
        id: pageId,
        name: page?.name ?? row.facebook_pages?.name ?? "Page",
        pictureUrl: page?.picture_url ?? row.facebook_pages?.picture_url ?? null,
        items: [],
      };
      accountGroup.pages.push(pageGroup);
    }

    pageGroup.items.push({
      id: row.id,
      contentPostId: row.content_post_id,
      facebookPageId: pageId,
      title: row.content_posts?.title ?? "Untitled",
      scheduledAt: row.scheduled_at,
      status: row.status,
    });
  }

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
        description="Schedules are grouped by Facebook account and Page, so you can see what is scheduled and what already posted."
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
          products={(products ?? []) as AffiliateProduct[]}
          pages={pagesWithAccount}
          groups={(groups ?? []) as FacebookGroup[]}
          selectedGroupIds={[]}
          selectedProductId={params.product}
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
                    <p className="text-[11px] text-zinc-500">{item.facebook_pages?.name ?? "Page"}</p>
                    <p className="text-[11px] text-zinc-500">{formatDateTime(item.scheduled_at)}</p>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      {boardAccounts.length === 0 ? (
        <EmptyState title="No schedules yet" description="Add a product, then create a schedule for a Page." />
      ) : (
        <ScheduleBoard accounts={boardAccounts} />
      )}
    </div>
  );
}
