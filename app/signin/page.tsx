import { auth, signIn, signOut } from "@/auth";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  const { error } = await searchParams;
  const isBanned = session?.user?.isBanned || error === "banned";

  if (session?.user && !session.user.isBanned) {
    if (!session.user.onboarded) {
      redirect("/onboarding");
    }
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6">
      <section className="w-full rounded-2xl border border-zinc-200 p-8 dark:border-zinc-800">
        <p className="text-sm font-medium text-indigo-600">StudyRooms</p>
        <h1 className="mt-3 text-3xl font-semibold">Sign in</h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          Use Google to join open study rooms.
        </p>
        {isBanned ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            This account has been banned.
          </p>
        ) : error ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            Unable to sign in. Please try again.
          </p>
        ) : null}
        {session?.user?.isBanned ? (
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/signin" });
            }}
            className="mt-6"
          >
            <button
              type="submit"
              className="w-full rounded-lg border border-zinc-300 px-4 py-3 font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Sign out
            </button>
          </form>
        ) : (
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/onboarding" });
            }}
            className="mt-8"
          >
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Continue with Google
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
