import { notFound } from "next/navigation";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth";
import type { AffiliateProduct, FacebookAccount, FacebookGroup, FacebookPage, PostingSchedule } from "@/types/database";

export default async function EditSchedulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();
  const [{ data: schedule }, { data: products }, { data: pages }, { data: groups }, { data: selected }, { data: accounts }] =
    await Promise.all([
      supabase.from("posting_schedules").select("*").eq("id", id).eq("user_id", userId).maybeSingle(),
      supabase.from("affiliate_products").select("*").eq("user_id", userId).eq("status", "active").order("created_at", { ascending: false }),
      supabase.from("facebook_pages").select("*").eq("user_id", userId),
      supabase.from("facebook_groups").select("*").eq("user_id", userId),
      supabase.from("posting_schedule_groups").select("facebook_group_id").eq("posting_schedule_id", id),
      supabase.from("facebook_accounts").select("id, name").eq("user_id", userId),
    ]);

  if (!schedule) notFound();
  const row = schedule as PostingSchedule;
  const { data: content } = await supabase
    .from("content_posts")
    .select("product_id")
    .eq("id", row.content_post_id)
    .eq("user_id", userId)
    .maybeSingle();
  const accountName = new Map(
    ((accounts ?? []) as Array<Pick<FacebookAccount, "id" | "name">>).map((account) => [account.id, account.name]),
  );
  const pagesWithAccount = ((pages ?? []) as FacebookPage[]).map((page) => ({
    ...page,
    accountName: accountName.get(page.facebook_account_id),
  }));

  return (
    <div>
      <PageHeader title="Edit schedule" description="Update the product, Page, weekday, time, or intended Groups." />
      <Card>
        <ScheduleForm
          schedule={row}
          products={(products ?? []) as AffiliateProduct[]}
          pages={pagesWithAccount}
          groups={(groups ?? []) as FacebookGroup[]}
          selectedGroupIds={(selected ?? []).map((item) => item.facebook_group_id)}
          selectedProductId={content?.product_id ?? ""}
        />
      </Card>
    </div>
  );
}
