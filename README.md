# StudyRooms

Open video study rooms built with Next.js, PostgreSQL, Prisma, and LiveKit.

## Phase 1 setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

3. Start PostgreSQL and create a database named `studyrooms`, or update `DATABASE_URL` in `.env`.

4. Apply the schema and seed the four permanent rooms:

   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

5. Start the app:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000.

## Google sign-in setup

1. Create an OAuth 2.0 Web application in Google Cloud Console.
2. Add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI.
3. Set these values in `.env`:

   ```dotenv
   AUTH_SECRET="generate-with-openssl-rand-base64-32"
   AUTH_GOOGLE_ID="your-google-client-id"
   AUTH_GOOGLE_SECRET="your-google-client-secret"
   AUTH_TRUST_HOST="true"
   ```

4. Start PostgreSQL, then apply the schema:

   ```bash
   npm run db:push
   npm run db:seed
   npm run dev
   ```

Visit `/signin`, sign in with Google, and complete `/onboarding`. Banned users are prevented from completing onboarding or joining rooms.

## LiveKit setup

For a local LiveKit server:

```dotenv
LIVEKIT_URL="ws://localhost:7880"
NEXT_PUBLIC_LIVEKIT_URL="ws://localhost:7880"
LIVEKIT_API_KEY="devkey"
LIVEKIT_API_SECRET="secret"
```

For LiveKit Cloud, use the WebSocket URL and API credentials from your project. Only environment values need to change.

After configuring LiveKit and PostgreSQL:

```bash
npm run db:push
npm run db:seed
npm run dev
```

Open a room, complete the pre-join preview, then join. The server issues a 10-minute token using the signed-in database user ID. The Silent Study room does not receive microphone publishing permission.

## Moderation

Set `ADMIN_EMAILS` to a comma-separated list of administrator Google account emails.

Administrator actions are available at `/admin`:

- Review and update reports
- Remove a participant from a room
- Ban a user
- Close a user-created room

Permanent rooms cannot be closed. Participant reports include a reason and optional note. Hiding a participant affects only the current browser.

## Testing

```bash
npm test
npm run lint
npm run build
```

## Deployment

1. Use a managed PostgreSQL database and set `DATABASE_URL` to its pooled connection string.
2. Configure Google OAuth with both production redirect URIs:
   - `https://your-domain/api/auth/callback/google`
3. Set `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, Google credentials, LiveKit credentials, `ADMIN_EMAILS`, and `CRON_SECRET`.
4. Use LiveKit Cloud or a hosted/self-hosted LiveKit server; change only `LIVEKIT_URL` and `NEXT_PUBLIC_LIVEKIT_URL` when moving environments.
5. Deploy the Next.js app on a Node-compatible host.
6. Run `npm run db:migrate` or `npm run db:push` against the production database.
7. Schedule `POST /api/cron/cleanup` once per day with:

   ```http
   Authorization: Bearer <CRON_SECRET>
   ```

   The included `vercel.json` configures the request daily at 00:00 UTC, which is compatible with Vercel Hobby cron limits.
