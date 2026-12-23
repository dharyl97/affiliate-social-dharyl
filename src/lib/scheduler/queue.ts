import { addDays, addMonths, addWeeks } from "date-fns";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { FacebookGraphError, publishPageFeed, publishPagePhotos } from "@/lib/facebook/graph";
import { buildFacebookPostMessage } from "@/lib/facebook/post-format";
import { parseStoredImages } from "@/lib/images";
import { manilaDayRange } from "@/lib/scheduler/weekly";
import type { RecurrenceRule } from "@/types/database";

const TEMPORARY_LOCK_MS = 5 * 60 * 1000;

function nextOccurrence(from: Date, rule: RecurrenceRule) {
  if (rule === "daily") return addDays(from, 1);
  if (rule === "weekly") return addWeeks(from, 1);
  if (rule === "monthly") return addMonths(from, 1);
  return null;
}

export async function enqueueDueSchedules(now = new Date()) {
  const admin = createAdminClient();
  const { data: schedules, error } = await admin
    .from("posting_schedules")
    .select("id, user_id, content_post_id, facebook_page_id, scheduled_at, recurrence_rule, recurrence_end_at, status")
    .eq("status", "scheduled")
    .lte("scheduled_at", now.toISOString());

  if (error) throw new Error(error.message);

  for (const schedule of schedules ?? []) {
    const { data: page } = await admin
      .from("facebook_pages")
      .select("id, facebook_account_id, is_enabled, connection_status")
      .eq("id", schedule.facebook_page_id)
      .single();

    const { data: groupsForSchedule } = await admin
      .from("posting_schedule_groups")
      .select("facebook_group_id")
      .eq("posting_schedule_id", schedule.id);

    const dayRange = manilaDayRange(schedule.scheduled_at);
    const { data: sameDay } = await admin
      .from("posting_schedules")
      .select("id, scheduled_at")
      .eq("user_id", schedule.user_id)
      .eq("content_post_id", schedule.content_post_id)
      .eq("facebook_page_id", schedule.facebook_page_id)
      .neq("status", "cancelled")
      .gte("scheduled_at", dayRange.start)
      .lt("scheduled_at", dayRange.end)
      .order("scheduled_at", { ascending: true });

    const earliestId = sameDay?.[0]?.id;
    const publishPage = !groupsForSchedule?.length || earliestId === schedule.id;

    if (publishPage) {
      const { data: existingPageJob } = await admin
        .from("posting_jobs")
        .select("id")
        .eq("posting_schedule_id", schedule.id)
        .eq("job_type", "page_publish")
        .in("status", ["pending", "processing"])
        .maybeSingle();

      if (!existingPageJob) {
        await admin.from("posting_jobs").insert({
          user_id: schedule.user_id,
          posting_schedule_id: schedule.id,
          content_post_id: schedule.content_post_id,
          facebook_account_id: page?.facebook_account_id ?? null,
          facebook_page_id: schedule.facebook_page_id,
          job_type: "page_publish",
          status: "pending",
        });
      }
    }

    for (const group of groupsForSchedule ?? []) {
      const { data: existingGroupJob } = await admin
        .from("posting_jobs")
        .select("id")
        .eq("posting_schedule_id", schedule.id)
        .eq("job_type", "group_manual")
        .eq("facebook_group_id", group.facebook_group_id)
        .in("status", ["pending", "processing"])
        .maybeSingle();

      if (!existingGroupJob) {
        await admin.from("posting_jobs").insert({
          user_id: schedule.user_id,
          posting_schedule_id: schedule.id,
          content_post_id: schedule.content_post_id,
          facebook_account_id: page?.facebook_account_id ?? null,
          facebook_page_id: schedule.facebook_page_id,
          facebook_group_id: group.facebook_group_id,
          job_type: "group_manual",
          status: "pending",
        });
      }
    }

    await admin
      .from("posting_schedules")
      .update({ status: "processing" })
      .eq("id", schedule.id);
  }
}

async function writeLog(values: Record<string, unknown>) {
  const admin = createAdminClient();
  await admin.from("posting_logs").insert(values);
}

async function notify(userId: string, title: string, body: string, type: string, entityType?: string, entityId?: string) {
  const admin = createAdminClient();
  await admin.from("notifications").insert({
    user_id: userId,
    title,
    body,
    type,
    related_entity_type: entityType ?? null,
    related_entity_id: entityId ?? null,
  });
}

async function completeScheduleIfDone(scheduleId: string) {
  const admin = createAdminClient();
  const { data: jobs } = await admin
    .from("posting_jobs")
    .select("status, job_type")
    .eq("posting_schedule_id", scheduleId);

  if (!jobs || jobs.length === 0) return;
  const unfinished = jobs.some((job) => job.status === "pending" || job.status === "processing");
  if (unfinished) return;

  const pageFailed = jobs.some((job) => job.job_type === "page_publish" && job.status === "failed");
  const { data: schedule } = await admin
    .from("posting_schedules")
    .select("id, user_id, content_post_id, facebook_page_id, scheduled_at, recurrence_rule, recurrence_end_at")
    .eq("id", scheduleId)
    .single();

  if (!schedule) return;

  await admin
    .from("posting_schedules")
    .update({ status: pageFailed ? "failed" : "completed" })
    .eq("id", scheduleId);

  const { data: remaining } = await admin
    .from("posting_schedules")
    .select("id")
    .eq("content_post_id", schedule.content_post_id)
    .in("status", ["scheduled", "processing"]);

  if (!remaining || remaining.length === 0) {
    await admin
      .from("content_posts")
      .update({ status: pageFailed ? "failed" : "published" })
      .eq("id", schedule.content_post_id);
  } else if (!pageFailed) {
    await admin
      .from("content_posts")
      .update({ status: "scheduled" })
      .eq("id", schedule.content_post_id);
  }

  if (!pageFailed && schedule.recurrence_rule !== "none") {
    const next = nextOccurrence(new Date(schedule.scheduled_at), schedule.recurrence_rule as RecurrenceRule);
    const end = schedule.recurrence_end_at ? new Date(schedule.recurrence_end_at) : null;
    if (next && (!end || next <= end)) {
      const { data: created } = await admin
        .from("posting_schedules")
        .insert({
          user_id: schedule.user_id,
          content_post_id: schedule.content_post_id,
          facebook_page_id: schedule.facebook_page_id,
          scheduled_at: next.toISOString(),
          timezone: "Asia/Manila",
          recurrence_rule: schedule.recurrence_rule,
          recurrence_end_at: schedule.recurrence_end_at,
          status: "scheduled",
        })
        .select("id")
        .single();

      if (created) {
        const { data: groups } = await admin
          .from("posting_schedule_groups")
          .select("facebook_group_id, user_id")
          .eq("posting_schedule_id", scheduleId);
        if (groups && groups.length > 0) {
          await admin.from("posting_schedule_groups").insert(
            groups.map((group) => ({
              posting_schedule_id: created.id,
              facebook_group_id: group.facebook_group_id,
              user_id: group.user_id,
            })),
          );
        }
        await admin
          .from("content_posts")
          .update({ status: "scheduled" })
          .eq("id", schedule.content_post_id);
      }
    }
  }
}

async function processPageJob(job: {
  id: string;
  user_id: string;
  posting_schedule_id: string;
  content_post_id: string;
  facebook_account_id: string | null;
  facebook_page_id: string | null;
  attempts: number;
  max_attempts: number;
}) {
  const admin = createAdminClient();
  const [{ data: content }, { data: page }, { data: account }, { data: schedule }] = await Promise.all([
    admin.from("content_posts").select("title, caption, affiliate_link, image_url").eq("id", job.content_post_id).single(),
    job.facebook_page_id
      ? admin.from("facebook_pages").select("id, name, page_id, is_enabled, can_create_content, connection_status").eq("id", job.facebook_page_id).single()
      : Promise.resolve({ data: null }),
    job.facebook_account_id
      ? admin.from("facebook_accounts").select("id, name, status").eq("id", job.facebook_account_id).single()
      : Promise.resolve({ data: null }),
    admin.from("posting_schedules").select("scheduled_at").eq("id", job.posting_schedule_id).single(),
  ]);

  const fail = async (message: string, temporary: boolean, apiResponse?: unknown) => {
    const attempts = job.attempts + 1;
    const canRetry = temporary && attempts < job.max_attempts;
    await admin
      .from("posting_jobs")
      .update({
        status: canRetry ? "pending" : "failed",
        attempts,
        last_error: message,
        next_retry_at: canRetry ? new Date(Date.now() + attempts * 60_000).toISOString() : null,
        locked_at: null,
      })
      .eq("id", job.id);

    await writeLog({
      user_id: job.user_id,
      content_post_id: job.content_post_id,
      posting_schedule_id: job.posting_schedule_id,
      posting_job_id: job.id,
      content_title: content?.title ?? null,
      facebook_account_id: account?.id ?? null,
      facebook_account_name: account?.name ?? null,
      facebook_page_id: page?.id ?? null,
      facebook_page_name: page?.name ?? null,
      scheduled_at: schedule?.scheduled_at ?? null,
      published_at: null,
      publishing_method: "page_api",
      api_response: apiResponse ?? null,
      status: canRetry ? "pending" : "failed",
      error_message: message,
    });

    if (!canRetry) {
      await notify(job.user_id, "Page publishing failed", message, "error", "posting_job", job.id);
    }
  };

  if (!content || !page) {
    await fail("Content or Facebook Page is missing", false);
    return;
  }
  if (!page.is_enabled || page.connection_status !== "connected") {
    await fail("The selected Facebook Page is disabled or disconnected", false);
    return;
  }
  if (!page.can_create_content) {
    await fail("This Page token does not include CREATE_CONTENT permission", false);
    return;
  }

  const { data: credentials } = await admin
    .from("facebook_page_credentials")
    .select("page_access_token_encrypted")
    .eq("facebook_page_id", page.id)
    .single();

  if (!credentials) {
    await fail("Page access token is missing. Reconnect the Facebook account.", false);
    return;
  }

  const message = buildFacebookPostMessage(content.caption, content.affiliate_link) || content.title;
  const pageAccessToken = decryptSecret(credentials.page_access_token_encrypted);
  const imageUrls = parseStoredImages(content.image_url);

  try {
    const result = imageUrls.length > 0
      ? await publishPagePhotos({
          pageId: page.page_id,
          pageAccessToken,
          imageUrls,
          caption: message,
        })
      : await publishPageFeed({
          pageId: page.page_id,
          pageAccessToken,
          message,
        });

    await admin
      .from("posting_jobs")
      .update({
        status: "completed",
        attempts: job.attempts + 1,
        last_error: null,
        locked_at: null,
      })
      .eq("id", job.id);

    await writeLog({
      user_id: job.user_id,
      content_post_id: job.content_post_id,
      posting_schedule_id: job.posting_schedule_id,
      posting_job_id: job.id,
      content_title: content.title,
      facebook_account_id: account?.id ?? null,
      facebook_account_name: account?.name ?? null,
      facebook_page_id: page.id,
      facebook_page_name: page.name,
      scheduled_at: schedule?.scheduled_at ?? null,
      published_at: new Date().toISOString(),
      publishing_method: "page_api",
      api_response: result,
      status: "completed",
      error_message: null,
    });
  } catch (error) {
    const temporary = error instanceof FacebookGraphError ? error.temporary : true;
    const messageText = error instanceof Error ? error.message : "Unknown publishing error";
    await fail(messageText, temporary, error instanceof FacebookGraphError ? { code: error.code } : null);
  }
}

async function processGroupJob(job: {
  id: string;
  user_id: string;
  posting_schedule_id: string;
  content_post_id: string;
  facebook_account_id: string | null;
  facebook_page_id: string | null;
  facebook_group_id: string | null;
}) {
  const admin = createAdminClient();
  const [{ data: content }, { data: page }, { data: account }, { data: group }, { data: schedule }] =
    await Promise.all([
      admin.from("content_posts").select("title, caption, affiliate_link, image_url").eq("id", job.content_post_id).single(),
      job.facebook_page_id
        ? admin.from("facebook_pages").select("id, name").eq("id", job.facebook_page_id).single()
        : Promise.resolve({ data: null }),
      job.facebook_account_id
        ? admin.from("facebook_accounts").select("id, name").eq("id", job.facebook_account_id).single()
        : Promise.resolve({ data: null }),
      job.facebook_group_id
        ? admin.from("facebook_groups").select("id, name, url").eq("id", job.facebook_group_id).single()
        : Promise.resolve({ data: null }),
      admin.from("posting_schedules").select("scheduled_at").eq("id", job.posting_schedule_id).single(),
    ]);

  await admin
    .from("posting_jobs")
    .update({ status: "completed", attempts: 1, locked_at: null, last_error: null })
    .eq("id", job.id);

  const groupName = group?.name ?? "Facebook Group";
  await writeLog({
    user_id: job.user_id,
    content_post_id: job.content_post_id,
    posting_schedule_id: job.posting_schedule_id,
    posting_job_id: job.id,
    content_title: content?.title ?? null,
    facebook_account_id: account?.id ?? null,
    facebook_account_name: account?.name ?? null,
    facebook_page_id: page?.id ?? null,
    facebook_page_name: page?.name ?? null,
    facebook_group_id: group?.id ?? null,
    facebook_group_name: groupName,
    scheduled_at: schedule?.scheduled_at ?? null,
    published_at: null,
    publishing_method: "group_manual",
    api_response: {
      note: "Meta discontinued the Facebook Groups API in April 2024. Manual sharing is required.",
      group_url: group?.url ?? null,
      caption: buildFacebookPostMessage(content?.caption, content?.affiliate_link) || content?.title || null,
      image_url: content?.image_url ?? null,
      image_urls: parseStoredImages(content?.image_url),
    },
    status: "manual_required",
    error_message: null,
  });

  await notify(
    job.user_id,
    "Manual Group share required",
    `Share to ${groupName}: ${buildFacebookPostMessage(content?.caption, content?.affiliate_link) || content?.title || "content"}. Official API publishing to Groups is not available.`,
    "manual_share",
    "facebook_group",
    group?.id,
  );
}

export async function processPendingJobs(limit = 100) {
  const admin = createAdminClient();
  const now = new Date();
  const staleLock = new Date(now.getTime() - TEMPORARY_LOCK_MS).toISOString();

  await admin
    .from("posting_jobs")
    .update({ status: "pending", locked_at: null })
    .eq("status", "processing")
    .lt("locked_at", staleLock);

  const { data: jobs, error } = await admin
    .from("posting_jobs")
    .select("*")
    .eq("status", "pending")
    .or(`next_retry_at.is.null,next_retry_at.lte.${now.toISOString()}`)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(error.message);

  let processed = 0;
  for (const job of jobs ?? []) {
    const { data: locked } = await admin
      .from("posting_jobs")
      .update({ status: "processing", locked_at: now.toISOString() })
      .eq("id", job.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (!locked) continue;

    if (job.job_type === "page_publish") {
      await processPageJob(job);
    } else {
      await processGroupJob(job);
    }
    await completeScheduleIfDone(job.posting_schedule_id);
    processed += 1;
  }

  return processed;
}

export async function runScheduler() {
  await enqueueDueSchedules();
  const processed = await processPendingJobs();
  return { processed };
}
