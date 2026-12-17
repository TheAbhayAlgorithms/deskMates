import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { startDirectCall } from "./actions";

export const instant = false;

export default async function CallsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }
  if (session.user.isBanned) {
    redirect("/signin?error=banned");
  }

  const { error } = await searchParams;

  const [users, history] = await Promise.all([
    prisma.user.findMany({
      where: {
        id: { not: session.user.id },
        isBanned: false,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
      },
    }),
    prisma.callHistory.findMany({
      where: {
        OR: [
          { callerId: session.user.id },
          { calleeId: session.user.id },
        ],
      },
      include: {
        caller: { select: { id: true, name: true, email: true } },
        callee: { select: { id: true, name: true, email: true } },
      },
      orderBy: { startedAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Calls &amp; history</h1>
        </div>
        <Link
          href="/"
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Back to rooms
        </Link>
      </header>

      {error ? (
        <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      <section className="mt-8 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
        <h2 className="text-xl font-semibold">Call a member directly</h2>
        {users.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">No other members have signed in yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {users.map((user) => (
              <div key={user.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="font-medium">{user.name ?? "Student"}</p>
                  {user.email ? (
                    <p className="text-xs text-zinc-500">{user.email}</p>
                  ) : null}
                </div>
                <form action={startDirectCall}>
                  <input type="hidden" name="targetUserId" value={user.id} />
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    Call
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
        <h2 className="text-xl font-semibold">Call history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">No calls yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {history.map((entry) => {
              const otherUser =
                entry.callerId === session.user.id ? entry.callee : entry.caller;
              const isDirect = Boolean(entry.calleeId && otherUser);

              return (
                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-medium">
                      {isDirect
                        ? `Call with ${otherUser?.name ?? otherUser?.email ?? "Student"}`
                        : entry.roomName}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {entry.callerId === session.user.id ? "Outgoing / Joined" : "Incoming"} ·{" "}
                      {entry.startedAt.toLocaleString()}
                    </p>
                  </div>
                  {isDirect && otherUser ? (
                    <form action={startDirectCall}>
                      <input type="hidden" name="targetUserId" value={otherUser.id} />
                      <button
                        type="submit"
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        Call again
                      </button>
                    </form>
                  ) : (
                    <Link
                      href={`/room/${entry.roomSlug}`}
                      className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                    >
                      Join room
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
