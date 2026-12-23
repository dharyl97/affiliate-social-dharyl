import { ContentForm } from "@/components/content/content-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import type { AffiliateProduct, FacebookGroup, FacebookPage } from "@/types/database";

export default async function NewContentPage() {
  const { supabase, userId } = await requireUser();
  const [{ data: products }, { data: pages }, { data: groups }] = await Promise.all([
    supabase.from("affiliate_products").select("*").eq("user_id", userId).eq("status", "active"),
    supabase.from("facebook_pages").select("*").eq("user_id", userId),
    supabase.from("facebook_groups").select("*").eq("user_id", userId),
  ]);

  return (
    <div>
      <PageHeader
        title="Create content"
        description="Posts go out as a plain caption, the Shopee link, and the product image."
      />
      <Card>
        <ContentForm
          products={(products ?? []) as AffiliateProduct[]}
          pages={(pages ?? []) as FacebookPage[]}
          groups={(groups ?? []) as FacebookGroup[]}
          selectedGroupIds={[]}
        />
      </Card>
    </div>
  );
}
