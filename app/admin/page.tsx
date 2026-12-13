import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  banUser,
  closeRoom,
  removeParticipant,
  updateReportStatus,
} from "./actions";

export const instant = false;

export default async function AdminPage() {
  const session = await auth();
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase());
  if (!session?.user?.email || !admins.includes(session.user.email.toLowerCase())) {
    redirect("/");
  }

  const reports = await prisma.report.findMany({
    include: {
      reporter: { select: { displayName: true, email: true } },
      reported: { select: { id: true, displayName: true, email: true, isBanned: true } },
      room: { select: { id: true, slug: true, name: true, isPermanent: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
      <h1 className="mt-2 text-3xl font-semibold">Admin moderation</h1>

      <section className="mt-8 space-y-4">
        {reports.length === 0 ? (
          <p className="text-sm text-zinc-500">No reports.</p>
        ) : (
          reports.map((report) => (
            <article key={report.id} className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-medium">{report.reason}</p>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {report.reporter.displayName ?? "Student"} reported{" "}
                    {report.reported.displayName ?? "Student"} in {report.room.name}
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
