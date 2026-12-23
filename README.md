# Shopee Affiliate Scheduler

Centralized content management and scheduling for Shopee affiliate posts on Facebook Pages, with a manual workflow for Facebook Groups.

Meta discontinued the Facebook Groups API in April 2024. This app publishes to **Facebook Pages** through the official Graph API and creates **manual sharing tasks** for Groups. It does not automate Group posting or collect Facebook passwords, cookies, or browser sessions.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- Supabase Auth, Postgres, Storage, and Row Level Security
- React Hook Form and Zod
- Official Meta OAuth and Graph API

## Installation

```bash
npm install
cp .env.local.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.local.example .env.local
```

Fill in `.env.local`. Never commit that file.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable or anon key for browser and user-scoped server clients |
| `SUPABASE_SECRET_KEY` | Server-only secret key. Never expose this in frontend code |
| `NEXT_PUBLIC_APP_URL` | Public app URL, for example `http://localhost:3000` |
| `APP_TIMEZONE` | Default `Asia/Manila` |
| `TOKEN_ENCRYPTION_KEY` | 32-byte hex key used to encrypt Facebook tokens at rest |
| `CRON_SECRET` | Shared secret for `/api/cron/process-queue` |
| `META_APP_ID` | Meta app ID |
| `META_APP_SECRET` | Meta app secret |
| `META_CONFIG_ID` | Facebook Login for Business configuration ID |
| `META_GRAPH_API_VERSION` | Graph API version, default `v27.0` |

Generate an encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Database setup

Migrations live in `supabase/migrations/`. Apply them to the existing Supabase project. Do not create these tables by hand in the dashboard.

With the Supabase SQL editor, paste and run:

`supabase/migrations/20261223000000_init_affiliate_scheduler.sql`

Or, if you have the database password:

```bash
# PowerShell
$env:SUPABASE_DB_PASSWORD = "your-database-password"
node scripts/apply-migration.mjs
```

The migration creates:

- `profiles`
- `facebook_accounts`
- `facebook_pages`
- `facebook_groups`
- `affiliate_products`
- `content_posts`
- `posting_schedules`
- `posting_logs`
- `notifications`

Supporting tables:

- `content_post_groups`
- `posting_schedule_groups`
- `posting_jobs`
- `facebook_credentials`
- `facebook_page_credentials`
- `oauth_states`

It also enables RLS, grants Data API access, creates the `product-images` storage bucket, and adds a profile trigger for new Auth users.

In Supabase Auth, add these redirect URLs:

- `http://localhost:3000/auth/callback`
- your production `/auth/callback` URL

If email confirmation is enabled, confirm the signup email before signing in.

## Meta app setup

1. Create a Meta app and enable Facebook Login for Business.
2. Add the OAuth redirect URI: `{NEXT_PUBLIC_APP_URL}/api/facebook/oauth/callback`
3. Create a User access token configuration with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, and `business_management`.
4. Set `META_APP_ID`, `META_APP_SECRET`, and `META_CONFIG_ID`.
5. Publishing to Pages that you do not own or manage, or serving other businesses, requires Meta App Review and Advanced Access.

The app never calls a Groups publishing endpoint.

## Local development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, then:

1. Connect a Facebook account after Meta credentials are configured.
2. Sync Pages.
3. Add Groups to the directory for manual sharing.
4. Add Shopee affiliate products.
5. Create and approve content.
6. Schedule posts in Asia/Manila time.
7. Process due jobs from the Schedules page, or call the cron endpoint.

## Scheduler

Due schedules are written to `posting_jobs` with statuses `pending`, `processing`, `completed`, and `failed`. Temporary Graph API errors are retried up to three times.

Protect production cron calls:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain.com/api/cron/process-queue
```

`vercel.json` schedules this route every 15 minutes with Vercel Schedules, which Hobby accounts allow. Set `CRON_SECRET` in the Vercel project. Vercel sends `Authorization: Bearer $CRON_SECRET` when that variable is configured. On Hobby, a run can start anywhere inside a 15-minute window.

## Scripts

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
```

## Deployment

1. Push the repository to GitHub.
2. Import the project in Vercel or another Node host.
3. Set every environment variable from `.env.local.example`.
4. Apply the SQL migration if it has not already been applied.
5. Set `NEXT_PUBLIC_APP_URL` to the production URL.
6. Add the production Meta OAuth redirect URI.
7. Confirm the cron secret and schedule.

## Security notes

- Facebook access tokens are encrypted and stored in server-only tables.
- Browser responses never include Facebook tokens or the Supabase secret key.
- RLS restricts every user-owned table to `auth.uid()`.
- `.env.local` is gitignored.
