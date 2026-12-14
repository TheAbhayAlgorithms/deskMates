import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { signInWithPin, signOutUserAction } from "./actions";

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  const { error } = await searchParams;
  const isBanned = user?.isBanned || error === "banned";

  if (user && !user.isBanned) {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6">
      <section className="w-full rounded-2xl border border-zinc-200 p-8 dark:border-zinc-800">
        <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
        <h1 className="mt-3 text-3xl font-semibold">Join with your PIN</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Enter the username and PIN assigned by the admin to view and join live study rooms.
        </p>

        {isBanned ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            This account has been banned.
          </p>
        ) : error ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        ) : null}

        {user?.isBanned ? (
          <form action={signOutUserAction} className="mt-6">
            <button
              type="submit"
              className="w-full rounded-lg border border-zinc-300 px-4 py-3 font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Sign out
            </button>
          </form>
        ) : (
          <form action={signInWithPin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                autoComplete="username"
                placeholder="e.g. user1"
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
                type="password"
                inputMode="numeric"
                required
                autoComplete="current-password"
                placeholder="Enter your PIN"
                className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Enter StudyRooms
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
