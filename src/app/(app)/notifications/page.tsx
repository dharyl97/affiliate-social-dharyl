import { MarkReadButton } from "@/components/notifications/notification-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/utils";
import type { Notification } from "@/types/database";

export default async function NotificationsPage() {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as Notification[];

  return (
    <div>
      <PageHeader title="Notifications" description="Manual Group shares and publishing failures appear here." />
      {rows.length === 0 ? (
        <EmptyState title="No notifications" description="You will be notified when a job needs attention." />
      ) : (
        <div className="grid gap-3">
          {rows.map((item) => (
            <Card key={item.id} className="flex items-start justify-between gap-4">
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-sm text-zinc-500">{item.body}</p>
                <p className="mt-2 text-xs text-zinc-400">{formatDateTime(item.created_at)}</p>
                <div className="mt-2">
                  <Badge value={item.is_read ? "completed" : "pending"} />
                </div>
              </div>
              {!item.is_read ? <MarkReadButton id={item.id} /> : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
