import { createClient } from "@/lib/supabase/server";
import type { DashboardStats } from "@/types/database";

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const supabase = await createClient();

  const [
    accounts,
    pages,
    products,
    scheduled,
    published,
    failed,
    manual,
  ] = await Promise.all([
    supabase.from("facebook_accounts").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("status", "disconnected"),
    supabase.from("facebook_pages").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("connection_status", "connected"),
    supabase.from("affiliate_products").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("posting_schedules").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled"),
    supabase.from("posting_logs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "completed").eq("publishing_method", "page_api"),
    supabase.from("posting_logs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "failed"),
    supabase.from("posting_logs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "manual_required"),
  ]);

  return {
    facebookAccounts: accounts.count ?? 0,
    facebookPages: pages.count ?? 0,
    affiliateProducts: products.count ?? 0,
    scheduledPosts: scheduled.count ?? 0,
    publishedPosts: published.count ?? 0,
    failedPosts: failed.count ?? 0,
    pendingManualShares: manual.count ?? 0,
  };
}
