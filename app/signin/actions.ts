"use server";

import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { clearUserSession, setUserSession, verifyPin } from "@/lib/session";
import { redirect } from "next/navigation";
import { z } from "zod";

const signInSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Enter your username.")
    .max(40, "Username is too long."),
  pin: z
    .string()
    .trim()
    .min(4, "Enter your PIN.")
    .max(20, "PIN is too long."),
});

export async function signInWithPin(formData: FormData) {
  const parsed = signInSchema.safeParse({
    username: formData.get("username"),
    pin: formData.get("pin"),
  });

  if (!parsed.success) {
    redirect(`/signin?error=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }

  const { username, pin } = parsed.data;
  const rateLimit = consumeRateLimit(`signin:${username}`, 10, 60_000);
  if (!rateLimit.allowed) {
    redirect(`/signin?error=${encodeURIComponent("Too many attempts. Please wait a minute.")}`);
  }

  const user = await prisma.user.findUnique({
    where: { username },
  });

  if (!user || !verifyPin(pin, user.pinHash)) {
    redirect(`/signin?error=${encodeURIComponent("Invalid username or PIN.")}`);
  }

  if (user.isBanned) {
    await clearUserSession();
    redirect("/signin?error=banned");
  }

  await setUserSession(user.id);
  redirect("/");
}

export async function signOutUserAction() {
  await clearUserSession();
  redirect("/signin");
}
