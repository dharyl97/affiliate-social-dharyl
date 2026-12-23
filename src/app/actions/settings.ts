"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { profileSchema } from "@/lib/validations";

export async function updateProfileAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    timezone: formData.get("timezone") || "Asia/Manila",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid profile" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      timezone: parsed.data.timezone,
    })
    .eq("id", userId);

  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { success: true };
}

export async function markNotificationReadAction(id: string) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/notifications");
  return { success: true };
}

export async function markManualShareDoneAction(logId: string) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("posting_logs")
    .update({
      status: "completed",
      published_at: new Date().toISOString(),
    })
    .eq("id", logId)
    .eq("user_id", userId)
    .eq("status", "manual_required");
  if (error) return { error: error.message };
  revalidatePath("/logs");
  revalidatePath("/dashboard");
  return { success: true };
}
