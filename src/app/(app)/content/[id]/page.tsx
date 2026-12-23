import { notFound } from "next/navigation";
import { ContentForm } from "@/components/content/content-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import type { AffiliateProduct, ContentPost, FacebookGroup, FacebookPage } from "@/types/database";

export default async function EditContentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();
  const [{ data: content }, { data: products }, { data: pages }, { data: groups }, { data: selected }] =
    await Promise.all([
      supabase.from("content_posts").select("*").eq("id", id).eq("user_id", userId).maybeSingle(),
      supabase.from("affiliate_products").select("*").eq("user_id", userId),
      supabase.from("facebook_pages").select("*").eq("user_id", userId),
      supabase.from("facebook_groups").select("*").eq("user_id", userId),
      supabase.from("content_post_groups").select("facebook_group_id").eq("content_post_id", id).eq("user_id", userId),
    ]);

  if (!content) notFound();

  return (
    <div>
      <PageHeader title="Edit content" description="You can edit content until it is published." />
      <Card>
        <ContentForm
          content={content as ContentPost}
          products={(products ?? []) as AffiliateProduct[]}
          pages={(pages ?? []) as FacebookPage[]}
          groups={(groups ?? []) as FacebookGroup[]}
          selectedGroupIds={(selected ?? []).map((row) => row.facebook_group_id)}
        />
      </Card>
    </div>
  );
}
