# DeskMates

> **Status: On Hold** — All external services (Vercel deployment, Supabase database, LiveKit Cloud, and Google OAuth credentials) have been removed for now. The codebase is preserved as-is; follow the setup steps below when resuming.

Open video study rooms and direct calls built with Next.js, PostgreSQL (Supabase), Prisma, Auth.js (Google), and LiveKit.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your credentials.

3. Push the Prisma schema to your PostgreSQL (Supabase) database and seed the 4 permanent rooms:

   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

## Google Sign-In Setup

1. Go to Google Cloud Console → **APIs & Services → Credentials → Create OAuth client ID (Web application)**.
2. Add Authorized redirect URIs:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://YOUR-VERCEL-DOMAIN.vercel.app/api/auth/callback/google`
3. Copy Client ID into `AUTH_GOOGLE_ID` and Client Secret into `AUTH_GOOGLE_SECRET`.
4. Generate `AUTH_SECRET` with `openssl rand -base64 32` and set `AUTH_TRUST_HOST="true"`.

## Supabase Setup

1. Create a project in Supabase.
2. Open **Connect** (or **Project Settings → Database**) and copy the **Session pooler** (port `5432`) PostgreSQL URI into `DATABASE_URL`.
3. Run `npm run db:push` and `npm run db:seed` against that `DATABASE_URL` so all tables (`User`, `Account`, `Session`, `Room`, `CallHistory`, `Report`) are created.

## Vercel Environment Variables

Set these in **Vercel → Project → Settings → Environment Variables**:

- `DATABASE_URL`
- `AUTH_SECRET`
- `AUTH_GOOGLE_ID`
- `AUTH_GOOGLE_SECRET`
- `AUTH_TRUST_HOST="true"`
- `LIVEKIT_URL`
- `NEXT_PUBLIC_LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `ADMIN_EMAILS` (comma-separated admin Google emails)
- `CRON_SECRET`

## Features

- **Direct Google Sign-In**: Users sign in directly with Google at `/signin`.
- **Open Study Rooms**: Join seeded or user-created LiveKit video/audio rooms.
- **Calls & Call History** (`/calls`): View your call history and directly call any signed-in member with one click.
- **Admin Moderation** (`/admin`): Accessible to emails in `ADMIN_EMAILS` to view users, recent calls, and reports, ban/unban users, remove participants, or close rooms.
