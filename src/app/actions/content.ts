"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { titleFromContent } from "@/lib/facebook/post-format";
import { serializeStoredImages } from "@/lib/images";
import { contentSchema } from "@/lib/validations";

export async function saveContentAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const groupIds = formData.getAll("groupIds").map(String).filter(Boolean);
  const parsed = contentSchema.safeParse({
    title: formData.get("title") || undefined,
    productId: formData.get("productId") || "",
    caption: formData.get("caption") || "",
    affiliateLink: formData.get("affiliateLink") || "",
    imageUrls: formData.getAll("imageUrls").map(String).filter(Boolean),
    facebookPageId: formData.get("facebookPageId") || "",
    groupIds,
    status: formData.get("status") || "approved",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid content details" };
  }

  const payload = {
    user_id: userId,
    title: parsed.data.title || titleFromContent(parsed.data.caption),
    product_id: parsed.data.productId || null,
    caption: parsed.data.caption || null,
    affiliate_link: parsed.data.affiliateLink || null,
    image_url: serializeStoredImages(parsed.data.imageUrls),
    facebook_page_id: parsed.data.facebookPageId || null,
    status: parsed.data.status,
  };

  const id = String(formData.get("id") ?? "");
  let contentId = id;

  if (id) {
    const { data: existing } = await supabase
      .from("content_posts")
      .select("status")
      .eq("id", id)
      .eq("user_id", userId)
      .single();
    if (existing && ["published"].includes(existing.status)) {
      return { error: "Published content cannot be edited." };
    }
    const { error } = await supabase.from("content_posts").update(payload).eq("id", id).eq("user_id", userId);
    if (error) return { error: error.message };
    await supabase.from("content_post_groups").delete().eq("content_post_id", id).eq("user_id", userId);
  } else {
    const { data, error } = await supabase.from("content_posts").insert(payload).select("id").single();
    if (error || !data) return { error: error?.message ?? "Unable to save content" };
    contentId = data.id;
  }

  if (parsed.data.groupIds.length > 0) {
    const { error } = await supabase.from("content_post_groups").insert(
      parsed.data.groupIds.map((groupId) => ({
        content_post_id: contentId,
        facebook_group_id: groupId,
        user_id: userId,
      })),
    );
    if (error) return { error: error.message };
  }

  revalidatePath("/content");
  return { success: true, id: contentId };
}

export async function updateContentStatusAction(id: string, status: string) {
  const { supabase, userId } = await requireUser();
  const allowed = ["draft", "pending_approval", "approved", "scheduled", "published", "failed"];
  if (!allowed.includes(status)) return { error: "Invalid status" };
  const { error } = await supabase
    .from("content_posts")
    .update({ status })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/content");
  return { success: true };
}

export async function deleteContentAction(id: string) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("content_posts").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/content");
  return { success: true };
}
