export type AccountStatus = "connected" | "expired" | "disconnected" | "error";
export type ProductStatus = "active" | "inactive" | "archived";
export type ContentStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "scheduled"
  | "published"
  | "failed";
export type ScheduleStatus = "scheduled" | "processing" | "completed" | "cancelled" | "failed";
export type JobStatus = "pending" | "processing" | "completed" | "failed";
export type RecurrenceRule = "none" | "daily" | "weekly" | "monthly";
export type PublishingMethod = "page_api" | "group_manual";
export type LogStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "manual_required"
  | "cancelled";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
};

export type FacebookAccount = {
  id: string;
  user_id: string;
  facebook_user_id: string;
  name: string;
  email: string | null;
  picture_url: string | null;
  token_expires_at: string | null;
  token_type: string | null;
  scopes: string[];
  status: AccountStatus;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type FacebookPage = {
  id: string;
  user_id: string;
  facebook_account_id: string;
  page_id: string;
  name: string;
  picture_url: string | null;
  category: string | null;
  tasks: string[];
  can_create_content: boolean;
  is_enabled: boolean;
  connection_status: AccountStatus;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
};

export type FacebookGroup = {
  id: string;
  user_id: string;
  facebook_account_id: string | null;
  facebook_page_id: string | null;
  name: string;
  url: string;
  description: string | null;
  notes: string | null;
  is_enabled: boolean;
  allows_page_participation: boolean;
  created_at: string;
  updated_at: string;
};

export type AffiliateProduct = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  affiliate_url: string;
  image_path: string | null;
  image_url: string | null;
  original_price: number | null;
  discounted_price: number | null;
  category: string | null;
  status: ProductStatus;
  created_at: string;
  updated_at: string;
};

export type ContentPost = {
  id: string;
  user_id: string;
  title: string;
  product_id: string | null;
  caption: string | null;
  affiliate_link: string | null;
  image_url: string | null;
  facebook_page_id: string | null;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
};

export type PostingSchedule = {
  id: string;
  user_id: string;
  content_post_id: string;
  facebook_page_id: string;
  scheduled_at: string;
  timezone: string;
  recurrence_rule: RecurrenceRule;
  recurrence_end_at: string | null;
  status: ScheduleStatus;
  created_at: string;
  updated_at: string;
};

export type PostingJob = {
  id: string;
  user_id: string;
  posting_schedule_id: string;
  content_post_id: string;
  facebook_account_id: string | null;
  facebook_page_id: string | null;
  facebook_group_id: string | null;
  job_type: "page_publish" | "group_manual";
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  next_retry_at: string | null;
  locked_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type PostingLog = {
  id: string;
  user_id: string;
  content_post_id: string | null;
  posting_schedule_id: string | null;
  posting_job_id: string | null;
  content_title: string | null;
  facebook_account_id: string | null;
  facebook_account_name: string | null;
  facebook_page_id: string | null;
  facebook_page_name: string | null;
  facebook_group_id: string | null;
  facebook_group_name: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  publishing_method: PublishingMethod;
  api_response: Record<string, unknown> | null;
  status: LogStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type Notification = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: "info" | "success" | "warning" | "error" | "manual_share";
  is_read: boolean;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: string;
  updated_at: string;
};

export type DashboardStats = {
  facebookAccounts: number;
  facebookPages: number;
  affiliateProducts: number;
  scheduledPosts: number;
  publishedPosts: number;
  failedPosts: number;
  pendingManualShares: number;
};
