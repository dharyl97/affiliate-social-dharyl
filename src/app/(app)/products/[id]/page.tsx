import { notFound } from "next/navigation";
import { ProductForm } from "@/components/products/product-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import type { AffiliateProduct } from "@/types/database";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();
  const { data } = await supabase
    .from("affiliate_products")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!data) notFound();

  return (
    <div>
      <PageHeader title="Edit product" description="Update the content, images, or Shopee link." />
      <Card>
        <ProductForm product={data as AffiliateProduct} />
      </Card>
    </div>
  );
}
