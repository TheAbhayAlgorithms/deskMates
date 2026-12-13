import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { completeOnboarding } from "./actions";

export const instant = false;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { displayName: true, onboardedAt: true, isBanned: true },
  });

  if (!user) {
    redirect("/signin");
  }
  if (user.isBanned) {
    redirect("/signin?error=banned");
  }
  if (user.onboardedAt) {
    redirect("/");
  }

  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-12">
      <section className="w-full rounded-2xl border border-zinc-200 p-8 dark:border-zinc-800">
        <p className="text-sm font-medium text-indigo-600">One last step</p>
        <h1 className="mt-3 text-3xl font-semibold">Set up your profile</h1>

        {error ? (
          <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        ) : null}

        <form action={completeOnboarding} className="mt-6 space-y-6">
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium">
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              required
              minLength={2}
              maxLength={40}
              defaultValue={user.displayName ?? ""}
              className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700"
            />
            <p className="mt-2 text-xs text-zinc-500">This is the name shown in rooms.</p>
          </div>

          <label className="flex gap-3 text-sm">
            <input id="isAdult" name="isAdult" type="checkbox" required className="mt-0.5" />
            <span>I confirm that I am 18 years of age or older.</span>
          </label>

          <label className="flex gap-3 text-sm">
            <input id="acceptsRules" name="acceptsRules" type="checkbox" required className="mt-0.5" />
            <span>
              I accept the{" "}
              <a href="/rules" className="font-medium text-indigo-600 underline">
                community rules
              </a>
              .
            </span>
          </label>

          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Finish setup
          </button>
        </form>
      </section>
    </main>
  );
}
