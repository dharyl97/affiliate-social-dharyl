import { titleFromContent } from "@/lib/facebook/post-format";
import { parseStoredImages } from "@/lib/images";
import type { requireUser } from "@/lib/auth";

type AppSupabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

export async function ensureContentFromProduct(
  supabase: AppSupabase,
  userId: string,
  productId: string,
  facebookPageId?: string,
) {
  const { data: product } = await supabase
    .from("affiliate_products")
    .select("id, name, description, affiliate_url, image_url")
    .eq("id", productId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!product) return { error: "Product was not found" };

  const caption = product.description?.trim() || product.name?.trim() || "";
  if (caption.length < 2) return { error: "This product needs content before it can be scheduled." };
  if (!product.affiliate_url) return { error: "This product needs a Shopee link before it can be scheduled." };
  if (parseStoredImages(product.image_url).length === 0) {
    return { error: "This product needs at least one image before it can be scheduled." };
  }

  const payload = {
    user_id: userId,
    product_id: product.id,
    title: titleFromContent(caption),
    caption,
    affiliate_link: product.affiliate_url,
    image_url: product.image_url,
    facebook_page_id: facebookPageId ?? null,
  };

  const { data: existing } = await supabase
    .from("content_posts")
    .select("id, status")
    .eq("user_id", userId)
    .eq("product_id", product.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    const nextStatus = ["scheduled", "published"].includes(existing.status) ? existing.status : "approved";
    const { error } = await supabase
      .from("content_posts")
      .update({ ...payload, status: nextStatus === "published" ? "approved" : nextStatus })
      .eq("id", existing.id)
      .eq("user_id", userId);
    if (error) return { error: error.message };
    return { id: existing.id };
  }

  const { data, error } = await supabase
    .from("content_posts")
    .insert({ ...payload, status: "approved" })
    .select("id")
    .single();

  if (error || !data) return { error: error?.message ?? "Unable to prepare this product for scheduling" };
  return { id: data.id };
}

export async function syncContentFromProduct(
  supabase: AppSupabase,
  userId: string,
  productId: string,
  values: {
    caption: string;
    affiliateUrl: string;
    imageUrl: string | null;
  },
) {
  const { error } = await supabase
    .from("content_posts")
    .update({
      title: titleFromContent(values.caption),
      caption: values.caption,
      affiliate_link: values.affiliateUrl,
      image_url: values.imageUrl,
    })
    .eq("user_id", userId)
    .eq("product_id", productId);

  return error;
}
