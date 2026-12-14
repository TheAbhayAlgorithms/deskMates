# StudyRooms

Open video study rooms built with Next.js, PostgreSQL, Prisma, and LiveKit.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

3. Start PostgreSQL and create a database named `studyrooms`, or update `DATABASE_URL` in `.env`.
4. Set `AUTH_SECRET` (e.g. `openssl rand -base64 32`) and `ADMIN_PASSWORD` in `.env`.

5. Apply the schema and seed the four permanent rooms:

   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

6. Start the app:

   ```bash
   npm run dev
   ```

7. Open `http://localhost:3000/admin` and sign in with `ADMIN_PASSWORD` to create users (e.g. `user1`, `user2`) and assign each user a PIN.
8. Users can then sign in at `http://localhost:3000/signin` using their assigned username and PIN to view and join live study rooms.

## LiveKit setup

For a local LiveKit server:

```dotenv
LIVEKIT_URL="ws://localhost:7880"
NEXT_PUBLIC_LIVEKIT_URL="ws://localhost:7880"
LIVEKIT_API_KEY="devkey"
LIVEKIT_API_SECRET="secret"
```

For LiveKit Cloud, use the WebSocket URL and API credentials from your project. Only environment values need to change.

Open a room, complete the pre-join preview, then join. The server issues a 10-minute token using the signed-in database user ID. The Silent Study room does not receive microphone publishing permission.

## Admin & Moderation

Visit `/admin` and sign in with `ADMIN_PASSWORD` to:

- Create users with a username and PIN
- Update user PINs, ban/unban, or delete users
- Review and update reports
- Remove a participant from a room
- Close a user-created room

Permanent rooms cannot be closed. Participant reports include a reason and optional note. Hiding a participant affects only the current browser.

## Testing

```bash
npm test
npm run lint
npm run build
```

## Deployment (Vercel)

1. Use a managed PostgreSQL database and set `DATABASE_URL` to its pooled connection string.
2. Set `AUTH_SECRET`, `ADMIN_PASSWORD`, LiveKit credentials (`LIVEKIT_URL`, `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`), and `CRON_SECRET`.
3. Run `npm run db:push` and `npm run db:seed` against the production database.
4. `vercel.json` configures `GET /api/cron/cleanup` daily at 00:00 UTC with `Authorization: Bearer <CRON_SECRET>`.
