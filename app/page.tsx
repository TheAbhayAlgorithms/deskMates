import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { createRoom, signOutAction } from "./rooms/actions";
import { RoomGrid } from "@/components/RoomGrid";

export const instant = false;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/signin");
  }
  if (session.user.isBanned) {
    redirect("/signin?error=banned");
  }

  const rooms = await prisma.room.findMany({
    orderBy: [{ isPermanent: "desc" }, { createdAt: "asc" }],
  });
  const createdRoom = await prisma.room.findFirst({
    where: { creatorId: session.user.id, isPermanent: false },
  });
  const { error } = await searchParams;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Open study rooms</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {session.user.name ?? session.user.email ?? "Student"}
          </span>
          <Link
            href="/calls"
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Call history
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
              Sign out
            </button>
          </form>
        </div>
      </header>

      {error ? (
        <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      <section className="mt-8">
        <RoomGrid
          rooms={rooms.map((room) => ({
            slug: room.slug,
            name: room.name,
            topic: room.topic,
            maxParticipants: room.maxParticipants,
            micDisabled: room.micDisabled,
          }))}
        />
      </section>

      <section className="mt-10 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
        <h2 className="text-xl font-semibold">Create a room</h2>
        {createdRoom ? (
          <div className="mt-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              You already created <strong>{createdRoom.name}</strong>.
            </p>
            <a href={`/room/${createdRoom.slug}`} className="mt-3 inline-block text-sm font-medium text-indigo-600 underline">
              Open your room
            </a>
          </div>
        ) : (
          <form action={createRoom} className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_120px_auto] md:items-end">
            <div>
              <label htmlFor="name" className="block text-sm font-medium">Name</label>
              <input id="name" name="name" required minLength={2} maxLength={60} className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" />
            </div>
            <div>
              <label htmlFor="topic" className="block text-sm font-medium">Topic</label>
              <input id="topic" name="topic" required minLength={2} maxLength={120} className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" />
            </div>
            <div>
              <label htmlFor="maxParticipants" className="block text-sm font-medium">Limit</label>
              <select id="maxParticipants" name="maxParticipants" defaultValue="6" className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-950">
                {[2, 3, 4, 5, 6, 7, 8].map((limit) => (
                  <option key={limit} value={limit}>{limit}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700">
              Create
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
