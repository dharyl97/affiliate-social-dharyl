-- Shopee Affiliate Scheduler
-- Initial schema, indexes, triggers, grants, storage, and RLS.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, timezone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'Asia/Manila'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;
revoke execute on function private.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  timezone text not null default 'Asia/Manila',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.facebook_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  facebook_user_id text not null,
  name text not null,
  email text,
  picture_url text,
  token_expires_at timestamptz,
  token_type text,
  scopes text[] not null default '{}',
  status text not null default 'connected'
    check (status in ('connected', 'expired', 'disconnected', 'error')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, facebook_user_id)
);

create table public.facebook_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  facebook_account_id uuid not null references public.facebook_accounts (id) on delete cascade,
  page_id text not null,
  name text not null,
  picture_url text,
  category text,
  tasks text[] not null default '{}',
  can_create_content boolean not null default false,
  is_enabled boolean not null default true,
  connection_status text not null default 'connected'
    check (connection_status in ('connected', 'expired', 'disconnected', 'error')),
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, page_id)
);

create table public.facebook_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  facebook_account_id uuid references public.facebook_accounts (id) on delete set null,
  facebook_page_id uuid references public.facebook_pages (id) on delete set null,
  name text not null,
  url text not null,
  description text,
  notes text,
  is_enabled boolean not null default true,
  allows_page_participation boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, url)
);

create table public.affiliate_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  affiliate_url text not null,
  image_path text,
  image_url text,
  original_price numeric(12, 2),
  discounted_price numeric(12, 2),
  category text,
  status text not null default 'active'
    check (status in ('active', 'inactive', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, affiliate_url)
);

create table public.content_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  product_id uuid references public.affiliate_products (id) on delete set null,
  caption text,
  affiliate_link text,
  image_url text,
  facebook_page_id uuid references public.facebook_pages (id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'approved', 'scheduled', 'published', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.content_post_groups (
  content_post_id uuid not null references public.content_posts (id) on delete cascade,
  facebook_group_id uuid not null references public.facebook_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (content_post_id, facebook_group_id)
);

create table public.posting_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  content_post_id uuid not null references public.content_posts (id) on delete cascade,
  facebook_page_id uuid not null references public.facebook_pages (id) on delete restrict,
  scheduled_at timestamptz not null,
  timezone text not null default 'Asia/Manila',
  recurrence_rule text not null default 'none'
    check (recurrence_rule in ('none', 'daily', 'weekly', 'monthly')),
  recurrence_end_at timestamptz,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'processing', 'completed', 'cancelled', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index posting_schedules_active_slot_uidx
  on public.posting_schedules (user_id, content_post_id, facebook_page_id, scheduled_at)
  where status in ('scheduled', 'processing');

create table public.posting_schedule_groups (
  posting_schedule_id uuid not null references public.posting_schedules (id) on delete cascade,
  facebook_group_id uuid not null references public.facebook_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (posting_schedule_id, facebook_group_id)
);

create table public.posting_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  posting_schedule_id uuid not null references public.posting_schedules (id) on delete cascade,
  content_post_id uuid not null references public.content_posts (id) on delete cascade,
  facebook_account_id uuid references public.facebook_accounts (id) on delete set null,
  facebook_page_id uuid references public.facebook_pages (id) on delete set null,
  facebook_group_id uuid references public.facebook_groups (id) on delete set null,
  job_type text not null check (job_type in ('page_publish', 'group_manual')),
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'failed')),
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  next_retry_at timestamptz,
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index posting_jobs_page_active_uidx
  on public.posting_jobs (posting_schedule_id)
  where job_type = 'page_publish' and status in ('pending', 'processing');

create unique index posting_jobs_group_active_uidx
  on public.posting_jobs (posting_schedule_id, facebook_group_id)
  where job_type = 'group_manual' and status in ('pending', 'processing');

create table public.posting_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  content_post_id uuid references public.content_posts (id) on delete set null,
  posting_schedule_id uuid references public.posting_schedules (id) on delete set null,
  posting_job_id uuid references public.posting_jobs (id) on delete set null,
  content_title text,
  facebook_account_id uuid references public.facebook_accounts (id) on delete set null,
  facebook_account_name text,
  facebook_page_id uuid references public.facebook_pages (id) on delete set null,
  facebook_page_name text,
  facebook_group_id uuid references public.facebook_groups (id) on delete set null,
  facebook_group_name text,
  scheduled_at timestamptz,
  published_at timestamptz,
  publishing_method text not null
    check (publishing_method in ('page_api', 'group_manual')),
  api_response jsonb,
  status text not null
    check (status in ('pending', 'processing', 'completed', 'failed', 'manual_required', 'cancelled')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null,
  type text not null default 'info'
    check (type in ('info', 'success', 'warning', 'error', 'manual_share')),
  is_read boolean not null default false,
  related_entity_type text,
  related_entity_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Secrets: never granted to anon/authenticated. Server admin client only.
create table public.facebook_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  facebook_account_id uuid not null unique references public.facebook_accounts (id) on delete cascade,
  user_access_token_encrypted text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.facebook_page_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  facebook_page_id uuid not null unique references public.facebook_pages (id) on delete cascade,
  page_access_token_encrypted text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.oauth_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  state text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index profiles_email_idx on public.profiles (email);

create index facebook_accounts_user_id_idx on public.facebook_accounts (user_id);
create index facebook_accounts_status_idx on public.facebook_accounts (user_id, status);

create index facebook_pages_user_id_idx on public.facebook_pages (user_id);
create index facebook_pages_account_id_idx on public.facebook_pages (facebook_account_id);
create index facebook_pages_enabled_idx on public.facebook_pages (user_id, is_enabled);

create index facebook_groups_user_id_idx on public.facebook_groups (user_id);
create index facebook_groups_account_id_idx on public.facebook_groups (facebook_account_id);
create index facebook_groups_page_id_idx on public.facebook_groups (facebook_page_id);
create index facebook_groups_enabled_idx on public.facebook_groups (user_id, is_enabled);

create index affiliate_products_user_id_idx on public.affiliate_products (user_id);
create index affiliate_products_category_idx on public.affiliate_products (user_id, category);
create index affiliate_products_status_idx on public.affiliate_products (user_id, status);
create index affiliate_products_created_at_idx on public.affiliate_products (user_id, created_at desc);

create index content_posts_user_id_idx on public.content_posts (user_id);
create index content_posts_product_id_idx on public.content_posts (product_id);
create index content_posts_page_id_idx on public.content_posts (facebook_page_id);
create index content_posts_status_idx on public.content_posts (user_id, status);

create index content_post_groups_user_id_idx on public.content_post_groups (user_id);
create index content_post_groups_group_id_idx on public.content_post_groups (facebook_group_id);

create index posting_schedules_user_id_idx on public.posting_schedules (user_id);
create index posting_schedules_content_id_idx on public.posting_schedules (content_post_id);
create index posting_schedules_page_id_idx on public.posting_schedules (facebook_page_id);
create index posting_schedules_due_idx on public.posting_schedules (status, scheduled_at);

create index posting_schedule_groups_user_id_idx on public.posting_schedule_groups (user_id);
create index posting_schedule_groups_group_id_idx on public.posting_schedule_groups (facebook_group_id);

create index posting_jobs_user_id_idx on public.posting_jobs (user_id);
create index posting_jobs_schedule_id_idx on public.posting_jobs (posting_schedule_id);
create index posting_jobs_content_id_idx on public.posting_jobs (content_post_id);
create index posting_jobs_account_id_idx on public.posting_jobs (facebook_account_id);
create index posting_jobs_page_id_idx on public.posting_jobs (facebook_page_id);
create index posting_jobs_group_id_idx on public.posting_jobs (facebook_group_id);
create index posting_jobs_queue_idx on public.posting_jobs (status, next_retry_at, created_at);

create index posting_logs_user_id_idx on public.posting_logs (user_id);
create index posting_logs_content_id_idx on public.posting_logs (content_post_id);
create index posting_logs_schedule_id_idx on public.posting_logs (posting_schedule_id);
create index posting_logs_job_id_idx on public.posting_logs (posting_job_id);
create index posting_logs_account_id_idx on public.posting_logs (facebook_account_id);
create index posting_logs_page_id_idx on public.posting_logs (facebook_page_id);
create index posting_logs_group_id_idx on public.posting_logs (facebook_group_id);
create index posting_logs_status_idx on public.posting_logs (user_id, status);
create index posting_logs_created_at_idx on public.posting_logs (user_id, created_at desc);

create index notifications_user_id_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id, is_read);

create index facebook_credentials_user_id_idx on public.facebook_credentials (user_id);
create index facebook_page_credentials_user_id_idx on public.facebook_page_credentials (user_id);
create index oauth_states_user_id_idx on public.oauth_states (user_id);
create index oauth_states_expires_at_idx on public.oauth_states (expires_at);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger facebook_accounts_set_updated_at before update on public.facebook_accounts
  for each row execute function private.set_updated_at();
create trigger facebook_pages_set_updated_at before update on public.facebook_pages
  for each row execute function private.set_updated_at();
create trigger facebook_groups_set_updated_at before update on public.facebook_groups
  for each row execute function private.set_updated_at();
create trigger affiliate_products_set_updated_at before update on public.affiliate_products
  for each row execute function private.set_updated_at();
create trigger content_posts_set_updated_at before update on public.content_posts
  for each row execute function private.set_updated_at();
create trigger posting_schedules_set_updated_at before update on public.posting_schedules
  for each row execute function private.set_updated_at();
create trigger posting_jobs_set_updated_at before update on public.posting_jobs
  for each row execute function private.set_updated_at();
create trigger posting_logs_set_updated_at before update on public.posting_logs
  for each row execute function private.set_updated_at();
create trigger notifications_set_updated_at before update on public.notifications
  for each row execute function private.set_updated_at();
create trigger facebook_credentials_set_updated_at before update on public.facebook_credentials
  for each row execute function private.set_updated_at();
create trigger facebook_page_credentials_set_updated_at before update on public.facebook_page_credentials
  for each row execute function private.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Grants (explicit; required when tables are not auto-exposed)
-- ---------------------------------------------------------------------------

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.facebook_accounts to authenticated;
grant select, insert, update, delete on public.facebook_pages to authenticated;
grant select, insert, update, delete on public.facebook_groups to authenticated;
grant select, insert, update, delete on public.affiliate_products to authenticated;
grant select, insert, update, delete on public.content_posts to authenticated;
grant select, insert, update, delete on public.content_post_groups to authenticated;
grant select, insert, update, delete on public.posting_schedules to authenticated;
grant select, insert, update, delete on public.posting_schedule_groups to authenticated;
grant select, insert, update, delete on public.posting_jobs to authenticated;
grant select, insert, update, delete on public.posting_logs to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;

grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.facebook_accounts to service_role;
grant select, insert, update, delete on public.facebook_pages to service_role;
grant select, insert, update, delete on public.facebook_groups to service_role;
grant select, insert, update, delete on public.affiliate_products to service_role;
grant select, insert, update, delete on public.content_posts to service_role;
grant select, insert, update, delete on public.content_post_groups to service_role;
grant select, insert, update, delete on public.posting_schedules to service_role;
grant select, insert, update, delete on public.posting_schedule_groups to service_role;
grant select, insert, update, delete on public.posting_jobs to service_role;
grant select, insert, update, delete on public.posting_logs to service_role;
grant select, insert, update, delete on public.notifications to service_role;
grant select, insert, update, delete on public.facebook_credentials to service_role;
grant select, insert, update, delete on public.facebook_page_credentials to service_role;
grant select, insert, update, delete on public.oauth_states to service_role;

revoke all on public.facebook_credentials from anon, authenticated;
revoke all on public.facebook_page_credentials from anon, authenticated;
revoke all on public.oauth_states from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.facebook_accounts enable row level security;
alter table public.facebook_pages enable row level security;
alter table public.facebook_groups enable row level security;
alter table public.affiliate_products enable row level security;
alter table public.content_posts enable row level security;
alter table public.content_post_groups enable row level security;
alter table public.posting_schedules enable row level security;
alter table public.posting_schedule_groups enable row level security;
alter table public.posting_jobs enable row level security;
alter table public.posting_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.facebook_credentials enable row level security;
alter table public.facebook_page_credentials enable row level security;
alter table public.oauth_states enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy facebook_accounts_all_own on public.facebook_accounts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy facebook_pages_all_own on public.facebook_pages
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy facebook_groups_all_own on public.facebook_groups
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy affiliate_products_all_own on public.affiliate_products
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy content_posts_all_own on public.content_posts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy content_post_groups_all_own on public.content_post_groups
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy posting_schedules_all_own on public.posting_schedules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy posting_schedule_groups_all_own on public.posting_schedule_groups
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy posting_jobs_all_own on public.posting_jobs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy posting_logs_all_own on public.posting_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy notifications_all_own on public.notifications
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Credential and OAuth tables: no policies for authenticated. Service role bypasses RLS.

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy product_images_select_public
  on storage.objects for select
  to public
  using (bucket_id = 'product-images');

create policy product_images_insert_own
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy product_images_update_own
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy product_images_delete_own
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
