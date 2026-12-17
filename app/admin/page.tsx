import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  banUser,
  closeRoom,
  removeParticipant,
  unbanUser,
  updateReportStatus,
} from "./actions";

export const instant = false;

export default async function AdminPage() {
  const session = await auth();
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (!session?.user?.email || !admins.includes(session.user.email.toLowerCase())) {
    redirect("/");
  }

  const [reports, users, callLogs] = await Promise.all([
    prisma.report.findMany({
      include: {
        reporter: { select: { name: true, email: true } },
        reported: { select: { id: true, name: true, email: true, isBanned: true } },
        room: { select: { id: true, slug: true, name: true, isPermanent: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        isBanned: true,
        createdAt: true,
      },
    }),
    prisma.callHistory.findMany({
      include: {
        caller: { select: { name: true, email: true } },
        callee: { select: { name: true, email: true } },
      },
      orderBy: { startedAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
          <h1 className="mt-1 text-3xl font-semibold">Admin moderation</h1>
        </div>
        <Link
          href="/"
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
        >
          Back to rooms
        </Link>
      </header>

      <section className="mt-8 space-y-4">
        <h2 className="text-xl font-semibold">Users ({users.length})</h2>
        {users.length === 0 ? (
          <p className="text-sm text-zinc-500">No users yet.</p>
        ) : (
          <div className="space-y-2">
            {users.map((user) => (
              <article key={user.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <div>
                  <p className="font-medium">{user.name ?? "Student"}</p>
                  <p className="text-xs text-zinc-500">{user.email}</p>
                </div>
                <form action={user.isBanned ? unbanUser : banUser}>
                  <input type="hidden" name="userId" value={user.id} />
                  <button
                    type="submit"
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
                  >
                    {user.isBanned ? "Unban" : "Ban"}
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-xl font-semibold">Recent calls ({callLogs.length})</h2>
        {callLogs.length === 0 ? (
          <p className="text-sm text-zinc-500">No call history yet.</p>
        ) : (
          <div className="space-y-2">
            {callLogs.map((log) => (
              <article key={log.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <div>
                  <p className="font-medium">
                    {log.caller.name ?? log.caller.email ?? "Student"}
                    {log.callee
                      ? ` → ${log.callee.name ?? log.callee.email ?? "Student"}`
                      : ` joined ${log.roomName}`}
                  </p>
                  <p className="text-xs text-zinc-500">{log.startedAt.toLocaleString()}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-xl font-semibold">Reports ({reports.length})</h2>
        {reports.length === 0 ? (
          <p className="text-sm text-zinc-500">No reports.</p>
        ) : (
          reports.map((report) => (
            <article key={report.id} className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-medium">{report.reason}</p>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {report.reporter.name ?? "Student"} reported{" "}
                    {report.reported.name ?? "Student"} in {report.room.name}
                  </p>
                  {report.note ? <p className="mt-2 text-sm">{report.note}</p> : null}
                  <p className="mt-2 text-xs text-zinc-500">
                    {report.reported.email} · {report.status} ·{" "}
                    {report.createdAt.toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
                  {report.status}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <form action={removeParticipant}>
                  <input type="hidden" name="roomSlug" value={report.room.slug} />
                  <input type="hidden" name="identity" value={report.reported.id} />
                  <button type="submit" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
                    Remove participant
                  </button>
                </form>
                <form action={banUser}>
                  <input type="hidden" name="userId" value={report.reported.id} />
                  <button
                    type="submit"
                    disabled={report.reported.isBanned}
                    className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 disabled:opacity-50 dark:border-red-900"
                  >
                    {report.reported.isBanned ? "Banned" : "Ban user"}
                  </button>
                </form>
                {!report.room.isPermanent ? (
                  <form action={closeRoom}>
                    <input type="hidden" name="roomId" value={report.room.id} />
                    <button type="submit" className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 dark:border-red-900">
                      Close room
                    </button>
                  </form>
                ) : null}
                <form action={updateReportStatus} className="flex gap-2">
                  <input type="hidden" name="reportId" value={report.id} />
                  <select name="status" defaultValue={report.status} className="rounded-lg border border-zinc-300 px-2 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950">
                    <option value="OPEN">Open</option>
                    <option value="REVIEWED">Reviewed</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                  <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">
                    Update
                  </button>
                </form>
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  );
}
