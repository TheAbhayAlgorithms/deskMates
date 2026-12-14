"use server";

import { prisma } from "@/lib/prisma";
import { getRoomServiceClient } from "@/lib/livekit";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  clearAdminSession,
  hashPin,
  isAdminAuthenticated,
  setAdminSession,
  verifyAdminPassword,
} from "@/lib/session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

async function requireAdmin() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin");
  }
}

export async function adminSignIn(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (!process.env.ADMIN_PASSWORD) {
    redirect(`/admin?error=${encodeURIComponent("ADMIN_PASSWORD is not configured.")}`);
  }

  const rateLimit = consumeRateLimit("admin-signin", 10, 60_000);
  if (!rateLimit.allowed) {
    redirect(`/admin?error=${encodeURIComponent("Too many login attempts. Please wait.")}`);
  }

  if (!verifyAdminPassword(password)) {
    redirect(`/admin?error=${encodeURIComponent("Invalid admin password.")}`);
  }

  await setAdminSession();
  redirect("/admin");
}

export async function adminSignOut() {
  await clearAdminSession();
  redirect("/admin");
}

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,40}$/, "Username must be 2-40 characters (letters, numbers, - or _)."),
  displayName: z.string().trim().max(40).optional(),
  pin: z
    .string()
    .trim()
    .min(4, "PIN must be at least 4 characters.")
    .max(20, "PIN must be 20 characters or fewer."),
});

export async function createUser(formData: FormData) {
  await requireAdmin();

  const parsed = createUserSchema.safeParse({
    username: formData.get("username"),
    displayName: formData.get("displayName") || undefined,
    pin: formData.get("pin"),
  });

  if (!parsed.success) {
    redirect(`/admin?error=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }

  const existing = await prisma.user.findUnique({
    where: { username: parsed.data.username },
    select: { id: true },
  });

  if (existing) {
    redirect(`/admin?error=${encodeURIComponent(`User "${parsed.data.username}" already exists.`)}`);
  }

  await prisma.user.create({
    data: {
      username: parsed.data.username,
      displayName: parsed.data.displayName || parsed.data.username,
      pinHash: hashPin(parsed.data.pin),
    },
  });

  revalidatePath("/admin");
  redirect(`/admin?notice=${encodeURIComponent(`Created user "${parsed.data.username}".`)}`);
}

const updatePinSchema = z.object({
  userId: z.string().cuid(),
  pin: z
    .string()
    .trim()
    .min(4, "PIN must be at least 4 characters.")
    .max(20, "PIN must be 20 characters or fewer."),
});

export async function updateUserPin(formData: FormData) {
  await requireAdmin();

  const parsed = updatePinSchema.safeParse({
    userId: formData.get("userId"),
    pin: formData.get("pin"),
  });

  if (!parsed.success) {
    redirect(`/admin?error=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }

  await prisma.user.update({
    where: { id: parsed.data.userId },
    data: { pinHash: hashPin(parsed.data.pin) },
  });

  revalidatePath("/admin");
  redirect(`/admin?notice=${encodeURIComponent("Updated user PIN.")}`);
}

export async function toggleBanUser(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const ban = String(formData.get("ban") ?? "") === "true";
  if (!userId) return;

  await prisma.user.update({
    where: { id: userId },
    data: { isBanned: ban },
  });
  revalidatePath("/admin");
}

export async function deleteUser(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return;

  await prisma.user.delete({
    where: { id: userId },
  });
  revalidatePath("/admin");
}

export async function removeParticipant(formData: FormData) {
  await requireAdmin();
  const roomSlug = String(formData.get("roomSlug") ?? "");
  const identity = String(formData.get("identity") ?? "");
  if (!roomSlug || !identity) return;

  await getRoomServiceClient().removeParticipant(roomSlug, identity);
  revalidatePath("/admin");
}

export async function banUser(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return;
  await prisma.user.update({
    where: { id: userId },
    data: { isBanned: true },
  });
  revalidatePath("/admin");
}

export async function closeRoom(formData: FormData) {
  await requireAdmin();
  const roomId = String(formData.get("roomId") ?? "");
  if (!roomId) return;

  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room || room.isPermanent) return;

  try {
    await getRoomServiceClient().deleteRoom(room.slug);
  } catch (error) {
    console.error(`Failed to delete LiveKit room ${room.slug}:`, error);
  }
  await prisma.room.delete({ where: { id: room.id } });
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function updateReportStatus(formData: FormData) {
  await requireAdmin();
  const reportId = String(formData.get("reportId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!reportId || !["OPEN", "REVIEWED", "RESOLVED"].includes(status)) return;
  await prisma.report.update({
    where: { id: reportId },
    data: { status: status as "OPEN" | "REVIEWED" | "RESOLVED" },
  });
  revalidatePath("/admin");
}
