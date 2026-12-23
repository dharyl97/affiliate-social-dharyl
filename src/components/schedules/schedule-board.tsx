import Link from "next/link";
import { CancelScheduleButton, CancelUpcomingButton } from "@/components/schedules/schedule-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import type { ScheduleStatus } from "@/types/database";

export type ScheduleBoardItem = {
  id: string;
  contentPostId: string;
  facebookPageId: string;
  title: string;
  scheduledAt: string;
  status: ScheduleStatus;
};

export type ScheduleBoardPage = {
  id: string;
  name: string;
  pictureUrl: string | null;
  items: ScheduleBoardItem[];
};

export type ScheduleBoardAccount = {
  id: string;
  name: string;
  pictureUrl: string | null;
  pages: ScheduleBoardPage[];
};

function countByStatus(items: ScheduleBoardItem[], statuses: ScheduleStatus[]) {
  return items.filter((item) => statuses.includes(item.status)).length;
}

function nextUpcoming(items: ScheduleBoardItem[]) {
  return items
    .filter((item) => item.status === "scheduled" || item.status === "processing")
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
}

function lastPosted(items: ScheduleBoardItem[]) {
  return items
    .filter((item) => item.status === "completed")
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0];
}

function groupByProduct(items: ScheduleBoardItem[]) {
  const groups = new Map<string, ScheduleBoardItem[]>();
  for (const item of items) {
    const current = groups.get(item.contentPostId) ?? [];
    current.push(item);
    groups.set(item.contentPostId, current);
  }
  return [...groups.entries()].map(([contentPostId, productItems]) => ({
    contentPostId,
    title: productItems[0]?.title ?? "Untitled",
    items: productItems.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
  }));
}

export function ScheduleBoard({ accounts }: { accounts: ScheduleBoardAccount[] }) {
  return (
    <div className="grid gap-6">
      {accounts.map((account) => (
        <section key={account.id} className="grid gap-3">
          <div className="flex items-center gap-3">
            {account.pictureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={account.pictureUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold">
                {account.name.slice(0, 1)}
              </div>
            )}
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Facebook account</p>
              <h2 className="text-lg font-semibold text-zinc-900">{account.name}</h2>
            </div>
          </div>

          {account.pages.map((page) => {
            const posted = countByStatus(page.items, ["completed"]);
            const scheduled = countByStatus(page.items, ["scheduled", "processing"]);
            const failed = countByStatus(page.items, ["failed"]);
            const products = groupByProduct(page.items);

            return (
              <Card key={page.id} className="grid gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    {page.pictureUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={page.pictureUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 font-semibold">
                        {page.name.slice(0, 1)}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Page</p>
                      <h3 className="text-base font-semibold text-zinc-900">{page.name}</h3>
                      <p className="mt-1 text-sm text-zinc-500">
                        {posted} posted · {scheduled} scheduled
                        {failed > 0 ? ` · ${failed} failed` : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3">
                  {products.map((product) => {
                    const productPosted = countByStatus(product.items, ["completed"]);
                    const productScheduled = countByStatus(product.items, ["scheduled", "processing"]);
                    const upcoming = nextUpcoming(product.items);
                    const postedItem = lastPosted(product.items);
                    const canCancel = product.items.some((item) => item.status === "scheduled" || item.status === "failed");

                    return (
                      <div key={product.contentPostId} className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="font-medium text-zinc-900">{product.title}</p>
                            <p className="mt-1 text-sm text-zinc-500">
                              {productPosted} posted · {productScheduled} scheduled
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                              {upcoming
                                ? `Next: ${formatDateTime(upcoming.scheduledAt)}`
                                : postedItem
                                  ? `Last posted: ${formatDateTime(postedItem.scheduledAt)}`
                                  : "No upcoming time"}
                            </p>
                          </div>
                          {canCancel ? (
                            <CancelUpcomingButton
                              contentPostId={product.contentPostId}
                              facebookPageId={page.id}
                            />
                          ) : null}
                        </div>

                        <details className="mt-3">
                          <summary className="cursor-pointer text-sm font-medium text-teal-700">
                            View posting times
                          </summary>
                          <div className="mt-3 grid gap-2">
                            {product.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-col gap-2 rounded-lg bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div>
                                  <p className="text-sm text-zinc-800">{formatDateTime(item.scheduledAt)}</p>
                                  <p className="text-xs text-zinc-500">
                                    {item.status === "completed" ? "Posted" : item.status === "scheduled" ? "Scheduled" : item.status}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge value={item.status === "completed" ? "published" : item.status} />
                                  {["scheduled", "failed"].includes(item.status) ? (
                                    <>
                                      <Link href={`/schedules/${item.id}`} className="text-sm font-medium text-teal-700">
                                        Edit
                                      </Link>
                                      <CancelScheduleButton id={item.id} />
                                    </>
                                  ) : null}
                                </div>
                              </div>
                            ))}
                          </div>
                        </details>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </section>
      ))}
    </div>
  );
}
