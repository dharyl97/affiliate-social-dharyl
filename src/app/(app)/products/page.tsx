import Link from "next/link";
import { ProductActions } from "@/components/products/product-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { AffiliateProduct } from "@/types/database";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { supabase, userId } = await requireUser();
  const params = await searchParams;
  let query = supabase.from("affiliate_products").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (params.q) query = query.ilike("name", `%${params.q}%`);
  if (params.category) query = query.eq("category", params.category);

  const { data } = await query;
  const products = (data ?? []) as AffiliateProduct[];
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))] as string[];

  return (
    <div>
      <PageHeader
        title="Affiliate Products"
        description="Store Shopee affiliate links, prices, and images. Duplicate affiliate URLs are blocked per account."
        actions={
          <Link href="/products/new">
            <Button type="button">Add product</Button>
          </Link>
        }
      />
      <form className="mb-4 grid gap-3 md:grid-cols-3">
        <Input name="q" placeholder="Search products" defaultValue={params.q ?? ""} />
        <Select name="category" defaultValue={params.category ?? ""}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </Select>
        <button className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white" type="submit">
          Filter
        </button>
      </form>
      {products.length === 0 ? (
        <EmptyState title="No products yet" description="Add a Shopee affiliate product to start creating content." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id}>
              {product.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.image_url} alt="" className="mb-4 h-40 w-full rounded-xl object-cover" />
              ) : null}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{product.name}</p>
                  <p className="text-sm text-zinc-500">{product.category || "Uncategorized"}</p>
                </div>
                <Badge value={product.status} />
              </div>
              <p className="mt-3 text-sm">
                {formatCurrency(product.discounted_price)}{" "}
                <span className="text-zinc-400 line-through">{formatCurrency(product.original_price)}</span>
              </p>
              <p className="mt-1 text-xs text-zinc-500">Added {formatDate(product.created_at)}</p>
              <div className="mt-4">
                <ProductActions id={product.id} affiliateUrl={product.affiliate_url} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
