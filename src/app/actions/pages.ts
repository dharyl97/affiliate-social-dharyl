"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { syncPagesForAccount } from "@/lib/facebook/accounts";

export async function togglePageAction(id: string, isEnabled: boolean) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("facebook_pages")
    .update({ is_enabled: isEnabled })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/pages");
  return { success: true };
}

export async function syncAccountPagesAction(accountId: string) {
  const { userId } = await requireUser();
  try {
    const count = await syncPagesForAccount(userId, accountId);
    revalidatePath("/pages");
    revalidatePath("/accounts");
    return { success: true, count };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to sync Pages" };
  }
}
