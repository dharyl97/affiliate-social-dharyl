"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { titleFromContent } from "@/lib/facebook/post-format";
import { productSchema } from "@/lib/validations";

export async function saveProductAction(formData: FormData) {
  const { supabase, userId } = await requireUser();
  const parsed = productSchema.safeParse({
    description: formData.get("description") || "",
    affiliateUrl: formData.get("affiliateUrl"),
    imageUrl: formData.get("imageUrl") || "",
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
    image_url: parsed.data.imageUrl,
    image_path: String(formData.get("imagePath") || "") || null,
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

  revalidatePath("/products");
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

  if (product?.image_path) {
    await supabase.storage.from("product-images").remove([product.image_path]);
  }

  const { error } = await supabase.from("affiliate_products").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath("/dashboard");
  return { success: true };
}
