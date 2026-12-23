import { GroupForm } from "@/components/groups/group-form";
import { GroupRowActions } from "@/components/groups/group-row-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Input, Select } from "@/components/ui/field";
import { requireUser } from "@/lib/auth";
import type { FacebookAccount, FacebookGroup, FacebookPage } from "@/types/database";

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; enabled?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  let query = supabase.from("facebook_groups").select("*").eq("user_id", userId).order("name");
  if (params.q) query = query.ilike("name", `%${params.q}%`);
  if (params.enabled === "true") query = query.eq("is_enabled", true);
  if (params.enabled === "false") query = query.eq("is_enabled", false);

  const [{ data: groups }, { data: accounts }, { data: pages }] = await Promise.all([
    query,
    supabase.from("facebook_accounts").select("id, name").eq("user_id", userId),
    supabase.from("facebook_pages").select("id, name").eq("user_id", userId),
  ]);

  const groupRows = (groups ?? []) as FacebookGroup[];

  return (
    <div>
      <PageHeader
        title="Facebook Groups"
        description="This directory stores Groups for planning and manual sharing. Meta discontinued the Groups API in April 2024, so the app never attempts official Group publishing."
      />
      <Card className="mb-6">
        <h2 className="mb-4 text-base font-semibold">Add group</h2>
        <GroupForm
          accounts={(accounts ?? []) as Pick<FacebookAccount, "id" | "name">[]}
          pages={(pages ?? []) as Pick<FacebookPage, "id" | "name">[]}
        />
      </Card>
      <form className="mb-4 grid gap-3 md:grid-cols-3">
        <Input name="q" placeholder="Search groups" defaultValue={params.q ?? ""} />
        <Select name="enabled" defaultValue={params.enabled ?? ""}>
          <option value="">All statuses</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </Select>
        <button className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white" type="submit">
          Filter
        </button>
      </form>
      {groupRows.length === 0 ? (
        <EmptyState title="No groups found" description="Add a Group URL to prepare manual sharing tasks." />
      ) : (
        <div className="grid gap-4">
          {groupRows.map((group) => (
            <Card key={group.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-medium">{group.name}</p>
                  <a href={group.url} className="text-sm text-teal-700" target="_blank" rel="noreferrer">
                    {group.url}
                  </a>
                  <p className="mt-2 text-sm text-zinc-500">{group.description || "No description"}</p>
                  {group.notes ? <p className="mt-1 text-xs text-zinc-500">Notes: {group.notes}</p> : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge value={group.is_enabled ? "active" : "inactive"} />
                    <Badge value={group.allows_page_participation ? "approved" : "draft"} />
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">
                    {group.allows_page_participation
                      ? "Marked as allowing Page participation. Sharing is still manual."
                      : "Page participation is not confirmed. Sharing remains manual."}
                  </p>
                </div>
                <GroupRowActions id={group.id} enabled={group.is_enabled} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
