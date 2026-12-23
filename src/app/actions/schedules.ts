"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { manilaLocalInputToIso } from "@/lib/utils";
import { scheduleSchema } from "@/lib/validations";
import { runScheduler } from "@/lib/scheduler/queue";

export async function saveScheduleAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const groupIds = formData.getAll("groupIds").map(String).filter(Boolean);
  const parsed = scheduleSchema.safeParse({
    contentPostId: formData.get("contentPostId"),
    facebookPageId: formData.get("facebookPageId"),
    scheduledLocal: formData.get("scheduledLocal"),
    recurrenceRule: formData.get("recurrenceRule") || "none",
    recurrenceEndLocal: formData.get("recurrenceEndLocal") || undefined,
    groupIds,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid schedule details" };
  }

  const { data: content } = await supabase
    .from("content_posts")
    .select("id, status")
    .eq("id", parsed.data.contentPostId)
    .eq("user_id", userId)
    .single();

  if (!content) return { error: "Content was not found" };
  if (!["approved", "scheduled"].includes(content.status)) {
    return { error: "Only approved content can be scheduled." };
  }

  const scheduledAt = manilaLocalInputToIso(parsed.data.scheduledLocal);
  const payload = {
    user_id: userId,
    content_post_id: parsed.data.contentPostId,
    facebook_page_id: parsed.data.facebookPageId,
    scheduled_at: scheduledAt,
    timezone: "Asia/Manila",
    recurrence_rule: parsed.data.recurrenceRule,
    recurrence_end_at: parsed.data.recurrenceEndLocal
      ? manilaLocalInputToIso(parsed.data.recurrenceEndLocal)
      : null,
    status: "scheduled",
  };

  const id = String(formData.get("id") ?? "");
  let scheduleId = id;

  if (id) {
    const { error } = await supabase
      .from("posting_schedules")
      .update(payload)
      .eq("id", id)
      .eq("user_id", userId)
      .in("status", ["scheduled", "failed"]);
    if (error) {
      if (error.code === "23505") return { error: "A schedule already exists for this content, Page, and time." };
      return { error: error.message };
    }
    await supabase.from("posting_schedule_groups").delete().eq("posting_schedule_id", id).eq("user_id", userId);
  } else {
    const { data, error } = await supabase.from("posting_schedules").insert(payload).select("id").single();
    if (error || !data) {
      if (error?.code === "23505") return { error: "A schedule already exists for this content, Page, and time." };
      return { error: error?.message ?? "Unable to create schedule" };
    }
    scheduleId = data.id;
  }

  if (parsed.data.groupIds.length > 0) {
    const { error } = await supabase.from("posting_schedule_groups").insert(
      parsed.data.groupIds.map((groupId) => ({
        posting_schedule_id: scheduleId,
        facebook_group_id: groupId,
        user_id: userId,
      })),
    );
    if (error) return { error: error.message };
  }

  await supabase
    .from("content_posts")
    .update({ status: "scheduled", facebook_page_id: parsed.data.facebookPageId })
    .eq("id", parsed.data.contentPostId)
    .eq("user_id", userId);

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  revalidatePath("/content");
  return { success: true };
}

export async function cancelScheduleAction(id: string) {
  const { supabase, userId } = await requireUser();
  const { data: schedule } = await supabase
    .from("posting_schedules")
    .select("content_post_id, status")
    .eq("id", id)
    .eq("user_id", userId)
    .single();

  if (!schedule) return { error: "Schedule not found" };
  if (!["scheduled", "failed"].includes(schedule.status)) {
    return { error: "Only pending schedules can be cancelled." };
  }

  const { error } = await supabase
    .from("posting_schedules")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  await supabase
    .from("posting_jobs")
    .update({ status: "failed", last_error: "Schedule cancelled" })
    .eq("posting_schedule_id", id)
    .eq("user_id", userId)
    .in("status", ["pending", "processing"]);

  await supabase
    .from("content_posts")
    .update({ status: "approved" })
    .eq("id", schedule.content_post_id)
    .eq("user_id", userId);

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function processQueueAction() {
  await requireUser();
  const result = await runScheduler();
  revalidatePath("/schedules");
  revalidatePath("/logs");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
  return { success: true, processed: result.processed };
}
