"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { titleFromContent } from "@/lib/facebook/post-format";
import { parseStoredImages, serializeStoredImages } from "@/lib/images";
import { syncContentFromProduct } from "@/lib/scheduler/from-product";
import { productSchema } from "@/lib/validations";

export async function saveProductAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const imageUrls = formData.getAll("imageUrls").map(String).filter(Boolean);
  const imagePaths = formData.getAll("imagePaths").map(String);
  const parsed = productSchema.safeParse({
    description: formData.get("description") || "",
    affiliateUrl: formData.get("affiliateUrl"),
    imageUrls,
    status: formData.get("status") || "active",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid product details" };
  }

  const payload = {
    user_id: userId,
    name: titleFromContent(parsed.data.description),
    description: parsed.data.description,
    affiliate_url: parsed.data.affiliateUrl,
    image_url: serializeStoredImages(parsed.data.imageUrls),
    image_path: serializeStoredImages(imagePaths.filter(Boolean)),
    status: parsed.data.status ?? "active",
  };

  const id = String(formData.get("id") ?? "");
  const query = id
    ? supabase.from("affiliate_products").update(payload).eq("id", id).eq("user_id", userId)
    : supabase.from("affiliate_products").insert(payload);

  const { error } = await query;
  if (error) {
    if (error.code === "23505") return { error: "This affiliate URL is already saved." };
    return { error: error.message };
  }

  if (id) {
    const syncError = await syncContentFromProduct(supabase, userId, id, {
      caption: parsed.data.description,
      affiliateUrl: parsed.data.affiliateUrl,
      imageUrl: payload.image_url,
    });
    if (syncError) return { error: syncError.message };
  }

  revalidatePath("/products");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteProductAction(id: string) {
  const { supabase, userId } = await requireUser();
  const { data: product } = await supabase
    .from("affiliate_products")
    .select("image_path")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  const imagePaths = parseStoredImages(product?.image_path);
  if (imagePaths.length > 0) {
    await supabase.storage.from("product-images").remove(imagePaths);
  }

  const { error } = await supabase.from("affiliate_products").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath("/dashboard");
  return { success: true };
}
