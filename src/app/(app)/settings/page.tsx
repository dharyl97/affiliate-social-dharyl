import { ProfileForm } from "@/components/settings/profile-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { isMetaConfigured } from "@/lib/env";

export default async function SettingsPage() {
  const { supabase, userId } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, timezone")
    .eq("id", userId)
    .maybeSingle();

  return (
    <div>
      <PageHeader title="Settings" description="Profile, timezone, and integration status." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-semibold">Profile</h2>
          <ProfileForm fullName={profile?.full_name ?? ""} timezone={profile?.timezone ?? "Asia/Manila"} />
        </Card>
        <Card>
          <h2 className="mb-4 text-base font-semibold">Integrations</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-zinc-500">Email</dt>
              <dd>{profile?.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Meta OAuth</dt>
              <dd>{isMetaConfigured() ? "Configured" : "META_APP_ID, META_APP_SECRET, and META_CONFIG_ID required"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Facebook Groups publishing</dt>
              <dd>Manual only. The Groups API was discontinued in April 2024.</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Scheduler</dt>
              <dd>Due jobs are processed every 15 minutes by /api/cron/process-queue, or immediately with the Process due jobs button.</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
