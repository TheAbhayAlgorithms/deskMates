"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { z } from "zod";

const onboardingSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(40, "Display name must be 40 characters or fewer."),
  isAdult: z.literal("on", {
    error: "You must confirm that you are 18 or older.",
  }),
  acceptsRules: z.literal("on", {
    error: "You must accept the community rules.",
  }),
});

export async function completeOnboarding(formData: FormData) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/signin");
  }

  const result = onboardingSchema.safeParse({
    displayName: formData.get("displayName"),
    isAdult: formData.get("isAdult"),
    acceptsRules: formData.get("acceptsRules"),
  });

  if (!result.success) {
    redirect(`/onboarding?error=${encodeURIComponent(result.error.issues[0].message)}`);
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user) {
    redirect("/signin");
  }
  if (user.isBanned) {
    redirect("/onboarding?error=This%20account%20has%20been%20banned.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      displayName: result.data.displayName,
      isAdult: true,
      onboardedAt: new Date(),
    },
  });

  redirect("/");
}
