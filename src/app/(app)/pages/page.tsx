import { PageToggle } from "@/components/pages/page-toggle";
import { SyncPagesButton } from "@/components/pages/sync-pages-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import type { FacebookAccount, FacebookPage } from "@/types/database";

export default async function PagesPage() {
  const { supabase, userId } = await requireUser();
  const [{ data: pages }, { data: accounts }] = await Promise.all([
    supabase.from("facebook_pages").select("*").eq("user_id", userId).order("name"),
    supabase.from("facebook_accounts").select("id, name, status").eq("user_id", userId).neq("status", "disconnected"),
  ]);

  const pageRows = (pages ?? []) as FacebookPage[];
  const accountRows = (accounts ?? []) as Pick<FacebookAccount, "id" | "name" | "status">[];
  const accountName = new Map(accountRows.map((account) => [account.id, account.name]));

  return (
    <div>
      <PageHeader
        title="Facebook Pages"
        description="Pages are retrieved from the official Graph API /me/accounts endpoint. Page access does not grant permission to post in Facebook Groups."
        actions={
          <div className="flex flex-wrap gap-2">
            {accountRows.map((account) => (
              <SyncPagesButton key={account.id} accountId={account.id} />
            ))}
          </div>
        }
      />

      {pageRows.length === 0 ? (
        <EmptyState
          title="No Pages synced yet"
          description="Connect a Facebook account, then sync the Pages that account manages."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {pageRows.map((page) => (
            <Card key={page.id} className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {page.picture_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={page.picture_url} alt="" className="h-12 w-12 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 font-semibold">
                    {page.name.slice(0, 1)}
                  </div>
                )}
                <div>
                  <p className="font-medium">{page.name}</p>
                  <p className="text-sm text-zinc-500">{accountName.get(page.facebook_account_id) ?? "Facebook account"}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {page.can_create_content ? "Can create Page content" : "CREATE_CONTENT task missing"}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Badge value={page.connection_status} />
                    <Badge value={page.is_enabled ? "active" : "inactive"} />
                  </div>
                </div>
              </div>
              <PageToggle id={page.id} enabled={page.is_enabled} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
