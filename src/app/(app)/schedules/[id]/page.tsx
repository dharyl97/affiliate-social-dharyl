import { notFound } from "next/navigation";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { isoToManilaLocalInput } from "@/lib/utils";
import type { ContentPost, FacebookGroup, FacebookPage, PostingSchedule } from "@/types/database";

export default async function EditSchedulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();
  const [{ data: schedule }, { data: contents }, { data: pages }, { data: groups }, { data: selected }] =
    await Promise.all([
      supabase.from("posting_schedules").select("*").eq("id", id).eq("user_id", userId).maybeSingle(),
      supabase.from("content_posts").select("*").eq("user_id", userId).in("status", ["approved", "scheduled"]),
      supabase.from("facebook_pages").select("*").eq("user_id", userId),
      supabase.from("facebook_groups").select("*").eq("user_id", userId),
      supabase.from("posting_schedule_groups").select("facebook_group_id").eq("posting_schedule_id", id),
    ]);

  if (!schedule) notFound();
  const row = schedule as PostingSchedule;

  return (
    <div>
      <PageHeader title="Edit schedule" description="Update the Page, time, recurrence, or intended Groups." />
      <Card>
        <ScheduleForm
          schedule={{
            ...row,
            scheduledLocal: isoToManilaLocalInput(row.scheduled_at),
            recurrenceEndLocal: row.recurrence_end_at ? isoToManilaLocalInput(row.recurrence_end_at) : "",
          }}
          contents={(contents ?? []) as ContentPost[]}
          pages={(pages ?? []) as FacebookPage[]}
          groups={(groups ?? []) as FacebookGroup[]}
          selectedGroupIds={(selected ?? []).map((item) => item.facebook_group_id)}
        />
      </Card>
    </div>
  );
}
