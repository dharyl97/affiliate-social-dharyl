import { CopyShareButton } from "@/components/logs/copy-share-button";
import { LogFilters } from "@/components/logs/log-filters";
import { ManualShareButton } from "@/components/logs/manual-share-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/utils";
import type { FacebookAccount, FacebookPage, PostingLog } from "@/types/database";

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; page?: string; status?: string; from?: string; to?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  let query = supabase.from("posting_logs").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (params.account) query = query.eq("facebook_account_id", params.account);
  if (params.page) query = query.eq("facebook_page_id", params.page);
  if (params.status) query = query.eq("status", params.status);
  if (params.from) query = query.gte("created_at", `${params.from}T00:00:00+08:00`);
  if (params.to) query = query.lte("created_at", `${params.to}T23:59:59+08:00`);

  const [{ data: logs }, { data: accounts }, { data: pages }] = await Promise.all([
    query,
    supabase.from("facebook_accounts").select("id, name").eq("user_id", userId),
    supabase.from("facebook_pages").select("id, name").eq("user_id", userId),
  ]);

  const rows = (logs ?? []) as PostingLog[];

  return (
    <div>
      <PageHeader
        title="Publishing Logs"
        description="Page posts use the official Graph API. Group rows are manual sharing tasks, not API publishes."
      />
      <LogFilters
        accounts={(accounts ?? []) as Pick<FacebookAccount, "id" | "name">[]}
        pages={(pages ?? []) as Pick<FacebookPage, "id" | "name">[]}
        values={params}
      />
      {rows.length === 0 ? (
        <EmptyState title="No publishing logs" description="Logs appear after the scheduler processes due jobs." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Content</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Page</th>
                <th className="px-4 py-3">Group</th>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Error / API</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((log) => (
                <tr key={log.id} className="border-t border-zinc-100 align-top">
                  <td className="px-4 py-3">{log.content_title ?? "—"}</td>
                  <td className="px-4 py-3">{log.facebook_account_name ?? "—"}</td>
                  <td className="px-4 py-3">{log.facebook_page_name ?? "—"}</td>
                  <td className="px-4 py-3">{log.facebook_group_name ?? "—"}</td>
                  <td className="px-4 py-3">{formatDateTime(log.scheduled_at)}</td>
                  <td className="px-4 py-3">{formatDateTime(log.published_at)}</td>
                  <td className="px-4 py-3">{log.publishing_method === "page_api" ? "Page API" : "Manual Group share"}</td>
                  <td className="px-4 py-3">
                    <Badge value={log.status} />
                  </td>
                  <td className="px-4 py-3">
                    <p className="max-w-xs text-xs text-zinc-500">
                      {log.error_message ?? (log.api_response ? JSON.stringify(log.api_response) : "—")}
                    </p>
                    {log.status === "manual_required" ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {typeof log.api_response?.caption === "string" ? (
                          <CopyShareButton text={log.api_response.caption} />
                        ) : null}
                        {typeof log.api_response?.group_url === "string" ? (
                          <a
                            href={log.api_response.group_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800"
                          >
                            Open Group
                          </a>
                        ) : null}
                        <ManualShareButton logId={log.id} />
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
