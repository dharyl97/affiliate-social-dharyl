"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { ensureContentFromProduct } from "@/lib/scheduler/from-product";
import { nextManilaOccurrence, planWeeklySchedules } from "@/lib/scheduler/weekly";
import { runScheduler } from "@/lib/scheduler/queue";
import { scheduleSchema } from "@/lib/validations";

async function insertScheduleGroups(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  userId: string,
  scheduleId: string,
  groupIds: string[],
) {
  if (groupIds.length === 0) return null;
  const { error } = await supabase.from("posting_schedule_groups").insert(
    groupIds.map((groupId) => ({
      posting_schedule_id: scheduleId,
      facebook_group_id: groupId,
      user_id: userId,
    })),
  );
  return error;
}

export async function saveScheduleAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const parsed = scheduleSchema.safeParse({
    productId: formData.get("productId"),
    facebookPageId: formData.get("facebookPageId"),
    weekdays: formData.getAll("weekdays").map(Number),
    batchTimes: formData.getAll("batchTimes").map(String).filter(Boolean).map((time) => time.slice(0, 5)),
    staggerHours: Number(formData.get("staggerHours") || 0),
    groupIds: formData.getAll("groupIds").map(String).filter(Boolean),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid schedule details" };
  }

  const prepared = await ensureContentFromProduct(
    supabase,
    userId,
    parsed.data.productId,
    parsed.data.facebookPageId,
  );
  if ("error" in prepared) return { error: prepared.error };
  const contentPostId = prepared.id;

  const id = String(formData.get("id") ?? "");

  if (id) {
    const scheduledAt = nextManilaOccurrence(parsed.data.weekdays[0], parsed.data.batchTimes[0]);
    const { error } = await supabase
      .from("posting_schedules")
      .update({
        content_post_id: contentPostId,
        facebook_page_id: parsed.data.facebookPageId,
        scheduled_at: scheduledAt,
        timezone: "Asia/Manila",
        recurrence_rule: "weekly",
        status: "scheduled",
      })
      .eq("id", id)
      .eq("user_id", userId)
      .in("status", ["scheduled", "failed"]);
    if (error) {
      if (error.code === "23505") return { error: "A schedule already exists for this product, Page, and time." };
      return { error: error.message };
    }
    await supabase.from("posting_schedule_groups").delete().eq("posting_schedule_id", id).eq("user_id", userId);
    const groupError = await insertScheduleGroups(supabase, userId, id, parsed.data.groupIds);
    if (groupError) return { error: groupError.message };
  } else {
    const planned = planWeeklySchedules({
      weekdays: parsed.data.weekdays,
      batchTimes: parsed.data.batchTimes,
      groupIds: parsed.data.groupIds,
      staggerHours: parsed.data.staggerHours,
    });

    for (const slot of planned) {
      const { data, error } = await supabase
        .from("posting_schedules")
        .insert({
          user_id: userId,
          content_post_id: contentPostId,
          facebook_page_id: parsed.data.facebookPageId,
          scheduled_at: slot.scheduledAt,
          timezone: "Asia/Manila",
          recurrence_rule: "weekly",
          status: "scheduled",
        })
        .select("id")
        .single();
      if (error || !data) {
        if (error?.code === "23505") return { error: "A schedule already exists for this product, Page, and time." };
        return { error: error?.message ?? "Unable to create schedule" };
      }
      const groupError = await insertScheduleGroups(supabase, userId, data.id, slot.groupIds);
      if (groupError) return { error: groupError.message };
    }
  }

  await supabase
    .from("content_posts")
    .update({ status: "scheduled", facebook_page_id: parsed.data.facebookPageId })
    .eq("id", contentPostId)
    .eq("user_id", userId);

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  revalidatePath("/products");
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

  const { data: remaining } = await supabase
    .from("posting_schedules")
    .select("id")
    .eq("content_post_id", schedule.content_post_id)
    .eq("user_id", userId)
    .in("status", ["scheduled", "processing"]);

  if (!remaining || remaining.length === 0) {
    await supabase
      .from("content_posts")
      .update({ status: "approved" })
      .eq("id", schedule.content_post_id)
      .eq("user_id", userId);
  }

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function cancelUpcomingSchedulesAction(contentPostId: string, facebookPageId: string) {
  const { supabase, userId } = await requireUser();
  const { data: rows, error: loadError } = await supabase
    .from("posting_schedules")
    .select("id")
    .eq("user_id", userId)
    .eq("content_post_id", contentPostId)
    .eq("facebook_page_id", facebookPageId)
    .in("status", ["scheduled", "failed"]);

  if (loadError) return { error: loadError.message };
  const ids = (rows ?? []).map((row) => row.id);
  if (ids.length === 0) return { error: "No upcoming schedules to cancel." };

  const { error } = await supabase
    .from("posting_schedules")
    .update({ status: "cancelled" })
    .eq("user_id", userId)
    .in("id", ids);
  if (error) return { error: error.message };

  await supabase
    .from("posting_jobs")
    .update({ status: "failed", last_error: "Schedule cancelled" })
    .eq("user_id", userId)
    .in("posting_schedule_id", ids)
    .in("status", ["pending", "processing"]);

  const { data: remaining } = await supabase
    .from("posting_schedules")
    .select("id")
    .eq("content_post_id", contentPostId)
    .eq("user_id", userId)
    .in("status", ["scheduled", "processing"]);

  if (!remaining || remaining.length === 0) {
    await supabase
      .from("content_posts")
      .update({ status: "approved" })
      .eq("id", contentPostId)
      .eq("user_id", userId);
  }

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { success: true, cancelled: ids.length };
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
