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
