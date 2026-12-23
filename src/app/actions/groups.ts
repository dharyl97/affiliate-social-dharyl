"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { groupSchema } from "@/lib/validations";

function emptyToNull(value?: string) {
  return value && value.length > 0 ? value : null;
}

export async function saveGroupAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const parsed = groupSchema.safeParse({
    name: formData.get("name"),
    url: formData.get("url"),
    description: formData.get("description") || undefined,
    notes: formData.get("notes") || undefined,
    facebookAccountId: formData.get("facebookAccountId") || "",
    facebookPageId: formData.get("facebookPageId") || "",
    isEnabled: formData.get("isEnabled") === "on" || formData.get("isEnabled") === "true",
    allowsPageParticipation:
      formData.get("allowsPageParticipation") === "on" ||
      formData.get("allowsPageParticipation") === "true",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid group details" };
  }

  const payload = {
    user_id: userId,
    name: parsed.data.name,
    url: parsed.data.url,
    description: emptyToNull(parsed.data.description),
    notes: emptyToNull(parsed.data.notes),
    facebook_account_id: emptyToNull(parsed.data.facebookAccountId),
    facebook_page_id: emptyToNull(parsed.data.facebookPageId),
    is_enabled: parsed.data.isEnabled,
    allows_page_participation: parsed.data.allowsPageParticipation,
  };

  const id = String(formData.get("id") ?? "");
  const query = id
    ? supabase.from("facebook_groups").update(payload).eq("id", id).eq("user_id", userId)
    : supabase.from("facebook_groups").insert(payload);

  const { error } = await query;
  if (error) {
    if (error.code === "23505") return { error: "This group URL is already saved." };
    return { error: error.message };
  }

  revalidatePath("/groups");
  return { success: true };
}

export async function toggleGroupAction(id: string, isEnabled: boolean) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("facebook_groups")
    .update({ is_enabled: isEnabled })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/groups");
  return { success: true };
}

export async function deleteGroupAction(id: string) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("facebook_groups").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/groups");
  return { success: true };
}
