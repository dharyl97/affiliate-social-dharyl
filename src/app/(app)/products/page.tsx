import Link from "next/link";
import { ProductActions } from "@/components/products/product-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { parseStoredImages } from "@/lib/images";
import { formatDate } from "@/lib/utils";
import type { AffiliateProduct } from "@/types/database";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  let query = supabase.from("affiliate_products").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (params.q) query = query.ilike("description", `%${params.q}%`);

  const { data } = await query;
  const products = (data ?? []) as AffiliateProduct[];

  return (
    <div>
      <PageHeader
        title="Affiliate Products"
        description="Save the Facebook content, one or more images, and the Shopee link. Duplicate affiliate URLs are blocked per account."
        actions={
          <Link href="/products/new">
            <Button type="button">Add product</Button>
          </Link>
        }
      />
      <form className="mb-4 grid gap-3 md:grid-cols-[1fr_auto]">
        <Input name="q" placeholder="Search content or link" defaultValue={params.q ?? ""} />
        <button className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white" type="submit">
          Filter
        </button>
      </form>
      {products.length === 0 ? (
        <EmptyState title="No products yet" description="Add content, images, and a Shopee link to start posting." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => {
            const images = parseStoredImages(product.image_url);
            return (
            <Card key={product.id}>
              <p className="font-medium">{product.description || product.name}</p>
              <a href={product.affiliate_url} className="mt-2 block truncate text-sm text-teal-700" target="_blank" rel="noreferrer">
                {product.affiliate_url}
              </a>
              {images.length > 0 ? (
                <div className={`mt-4 grid gap-2 ${images.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                  {images.slice(0, 4).map((image) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={image} src={image} alt="" className="h-40 w-full rounded-xl object-cover" />
                  ))}
                </div>
              ) : null}
              <p className="mt-1 text-xs text-zinc-500">Added {formatDate(product.created_at)}</p>
              <div className="mt-4">
                <ProductActions id={product.id} affiliateUrl={product.affiliate_url} />
              </div>
            </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
