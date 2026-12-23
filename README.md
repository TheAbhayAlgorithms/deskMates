# DeskMates

> **Status: On Hold** — External services (Vercel deployment, Supabase database, LiveKit Cloud, and Google OAuth credentials) have been removed for now.

Open video study rooms and direct calls built with Next.js, PostgreSQL (Supabase), Prisma, Auth.js (Google), and LiveKit.

## Key Features

- **Study Rooms & Direct Calls**: Real-time video/audio rooms powered by LiveKit (`@livekit/components-react`, `livekit-server-sdk`).
- **Google Authentication**: Auth.js v5 (`next-auth`) with `@auth/prisma-adapter`.
- **Admin Dashboard (`/admin`)**: Restricted by `ADMIN_EMAILS`.
- **Room Counts & Cleanup Cron**: Live room occupancy (`app/api/rooms/counts`) and scheduled cleanup (`app/api/cron/cleanup`).

## Tech Stack

- **Framework**: Next.js 16.5 (App Router), React 19, TypeScript 5, Tailwind CSS v4
- **Database & Auth**: PostgreSQL, Prisma 6, Auth.js v5 (`next-auth`)
- **Realtime Video**: LiveKit (`livekit-client`, `livekit-server-sdk`)
- **Testing**: Vitest, ESLint

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL database (e.g., Supabase)
- LiveKit Cloud project & Google OAuth credentials

## Installation & Running

```bash
git clone https://github.com/TheAbhayAlgorithms/deskMates.git
cd deskMates
npm install
cp .env.example .env
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Available scripts in `package.json`:

- `npm run dev` — Start development server
- `npm run build` — Generate Prisma client and build Next.js
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest suite
- `npm run db:generate` / `db:migrate` / `db:push` / `db:seed` / `db:studio` — Prisma commands

## Environment Variables

See `.env.example`:

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Auth.js session secret |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google OAuth client credentials |
| `AUTH_TRUST_HOST` | Trust proxy host header (`true`) |
| `LIVEKIT_URL` / `NEXT_PUBLIC_LIVEKIT_URL` | LiveKit WebSocket URL |
| `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | LiveKit server API credentials |
| `ADMIN_EMAILS` | Comma-separated admin Google emails |
| `CRON_SECRET` | Secret for `/api/cron/cleanup` |

## Tests

```bash
npm test
```

## Folder Structure

```text
.
├── app/            # Next.js App Router pages, admin, and API routes
├── components/     # UI and LiveKit components
├── lib/            # Prisma client and helpers
├── prisma/         # Prisma schema and seed
└── types/          # TypeScript declarations
```

## Contributing

1. Fork the repository and create a feature branch.
2. Run `npm run lint`, `npm test`, and `npm run build` before opening a pull request.
