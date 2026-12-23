import { AccountActions } from "@/components/accounts/account-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { isMetaConfigured } from "@/lib/env";
import { formatDateTime } from "@/lib/utils";
import type { FacebookAccount } from "@/types/database";

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  const { data } = await supabase
    .from("facebook_accounts")
    .select("id, user_id, facebook_user_id, name, email, picture_url, token_expires_at, token_type, scopes, status, last_synced_at, last_error, created_at, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  const accounts = (data ?? []) as FacebookAccount[];
  const metaReady = isMetaConfigured();

  return (
    <div>
      <PageHeader
        title="Facebook Accounts"
        description="Connect accounts with official Meta OAuth. Passwords, cookies, and browser sessions are never requested or stored."
        actions={
          metaReady ? (
            <a href="/api/facebook/oauth/start">
              <Button type="button">Connect Facebook account</Button>
            </a>
          ) : (
            <Button type="button" disabled>
              Connect Facebook account
            </Button>
          )
        }
      />

      {!metaReady ? (
        <Card className="mb-4 border-amber-200 bg-amber-50">
          <p className="text-sm text-amber-900">
            Add META_APP_ID, META_APP_SECRET, and META_CONFIG_ID to enable official Facebook Login. Supported permissions:
            pages_show_list, pages_read_engagement, pages_manage_posts, and business_management.
          </p>
        </Card>
      ) : null}
      {params.error ? <p className="mb-4 text-sm text-red-600">{params.error}</p> : null}
      {params.connected ? <p className="mb-4 text-sm text-teal-700">Facebook account connected.</p> : null}

      {accounts.length === 0 ? (
        <EmptyState
          title="No Facebook accounts connected"
          description="Connect an account to retrieve the Pages you manage."
        />
      ) : (
        <div className="grid gap-4">
          {accounts.map((account) => {
            const expired =
              account.status === "expired" ||
              (account.token_expires_at ? new Date(account.token_expires_at) < new Date() : false);
            return (
              <Card key={account.id} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  {account.picture_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={account.picture_url} alt="" className="h-12 w-12 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold">
                      {account.name.slice(0, 1)}
                    </div>
                  )}
                  <div>
                    <p className="font-medium">{account.name}</p>
                    <p className="text-sm text-zinc-500">{account.email ?? account.facebook_user_id}</p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Token expires: {formatDateTime(account.token_expires_at)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-3 sm:items-end">
                  <Badge value={expired ? "expired" : account.status} />
                  <AccountActions accountId={account.id} disabled={account.status === "disconnected"} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
