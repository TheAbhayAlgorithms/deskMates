import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/session";
import {
  adminSignIn,
  adminSignOut,
  banUser,
  closeRoom,
  createUser,
  deleteUser,
  removeParticipant,
  toggleBanUser,
  updateReportStatus,
  updateUserPin,
} from "./actions";

export const instant = false;

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const authenticated = await isAdminAuthenticated();
  const { error, notice } = await searchParams;

  if (!authenticated) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-6">
        <section className="w-full rounded-2xl border border-zinc-200 p-8 dark:border-zinc-800">
          <p className="text-sm font-medium text-indigo-600">StudyRooms Admin</p>
          <h1 className="mt-3 text-3xl font-semibold">Admin access</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Sign in with the admin password to create users, assign PINs, and moderate rooms.
          </p>

          {error ? (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {error}
            </p>
          ) : null}

          <form action={adminSignIn} className="mt-6 space-y-4">
            <div>
              <label htmlFor="password" className="block text-sm font-medium">
                Admin password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700"
            >
              Sign in to Admin
            </button>
          </form>
        </section>
      </main>
    );
  }

  const [users, reports] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        displayName: true,
        isBanned: true,
        createdAt: true,
      },
    }),
    prisma.report.findMany({
      include: {
        reporter: { select: { username: true, displayName: true } },
        reported: { select: { id: true, username: true, displayName: true, isBanned: true } },
        room: { select: { id: true, slug: true, name: true, isPermanent: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
          <h1 className="mt-1 text-3xl font-semibold">Admin panel</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
          >
            Rooms
          </Link>
          <form action={adminSignOut}>
            <button
              type="submit"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
            >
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
      {notice ? (
        <p role="status" className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {notice}
        </p>
      ) : null}

      <section className="mt-8 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
        <h2 className="text-xl font-semibold">Create user</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Only users created here can sign in with their username and PIN to join live rooms.
        </p>
        <form action={createUser} className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <div>
            <label htmlFor="username" className="block text-sm font-medium">
              Username
            </label>
            <input
              id="username"
              name="username"
              required
              minLength={2}
              maxLength={40}
              pattern="[a-zA-Z0-9_-]+"
              placeholder="user1"
              className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700"
            />
          </div>
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium">
              Display name (optional)
            </label>
            <input
              id="displayName"
              name="displayName"
              maxLength={40}
              placeholder="User 1"
              className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700"
            />
          </div>
          <div>
            <label htmlFor="pin" className="block text-sm font-medium">
              PIN
            </label>
            <input
              id="pin"
              name="pin"
              type="text"
              inputMode="numeric"
              required
              minLength={4}
              maxLength={20}
              placeholder="4+ digits"
              className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700"
          >
            Create user
          </button>
        </form>
      </section>

      <section className="mt-8 space-y-4">
        <h2 className="text-xl font-semibold">Users ({users.length})</h2>
        {users.length === 0 ? (
          <p className="text-sm text-zinc-500">No users created yet.</p>
        ) : (
          <div className="space-y-3">
            {users.map((user) => (
              <article
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{user.username}</p>
                    {user.displayName && user.displayName !== user.username ? (
                      <span className="text-sm text-zinc-500">({user.displayName})</span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        user.isBanned
                          ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      }`}
                    >
                      {user.isBanned ? "Banned" : "Active"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    Created {user.createdAt.toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <form action={updateUserPin} className="flex items-center gap-2">
                    <input type="hidden" name="userId" value={user.id} />
                    <input
                      name="pin"
                      type="text"
                      inputMode="numeric"
                      required
                      minLength={4}
                      maxLength={20}
                      placeholder="New PIN"
                      aria-label={`New PIN for ${user.username}`}
                      className="w-28 rounded-lg border border-zinc-300 bg-transparent px-2.5 py-1.5 text-sm dark:border-zinc-700"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
                    >
                      Set PIN
                    </button>
                  </form>

                  <form action={toggleBanUser}>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="ban" value={user.isBanned ? "false" : "true"} />
                    <button
                      type="submit"
                      className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-700 dark:border-amber-900 dark:text-amber-300"
                    >
                      {user.isBanned ? "Unban" : "Ban"}
                    </button>
                  </form>

                  <form action={deleteUser}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 dark:border-red-900 dark:text-red-300"
                    >
                      Delete
                    </button>
                  </form>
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
                    {report.reporter.displayName ?? report.reporter.username} reported{" "}
                    {report.reported.displayName ?? report.reported.username} in {report.room.name}
                  </p>
                  {report.note ? <p className="mt-2 text-sm">{report.note}</p> : null}
                  <p className="mt-2 text-xs text-zinc-500">
                    @{report.reported.username} · {report.status} ·{" "}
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
