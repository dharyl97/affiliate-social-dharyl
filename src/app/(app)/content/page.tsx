import Link from "next/link";
import { ContentActions } from "@/components/content/content-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/utils";
import type { ContentPost } from "@/types/database";

export default async function ContentPage() {
  const { supabase, userId } = await requireUser();
  const { data } = await supabase
    .from("content_posts")
    .select("*, facebook_pages(name), affiliate_products(name)")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  const posts = (data ?? []) as Array<
    ContentPost & {
      facebook_pages: { name: string } | null;
      affiliate_products: { name: string } | null;
    }
  >;

  return (
    <div>
      <PageHeader
        title="Content"
        description="Create a post from content, one or more images, and a Shopee link. Group selections are stored for manual sharing."
        actions={
          <Link href="/content/new">
            <Button type="button">Create content</Button>
          </Link>
        }
      />
      {posts.length === 0 ? (
        <EmptyState title="No content yet" description="Create a post with content, one or more images, a Shopee link, and a Page." />
      ) : (
        <div className="grid gap-4">
          {posts.map((post) => (
            <Card key={post.id} className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">{post.title}</p>
                <p className="text-sm text-zinc-500">
                  {post.affiliate_products?.name ?? "No product"} · {post.facebook_pages?.name ?? "No Page"} ·{" "}
                  {formatDateTime(post.updated_at)}
                </p>
                <div className="mt-2">
                  <Badge value={post.status} />
                </div>
              </div>
              <ContentActions id={post.id} status={post.status} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
