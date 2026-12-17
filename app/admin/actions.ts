"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getRoomServiceClient } from "@/lib/livekit";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

function isAdmin(sessionEmail: string | null | undefined) {
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(sessionEmail && admins.includes(sessionEmail.toLowerCase()));
}

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email || !isAdmin(session.user.email)) {
    redirect("/");
  }
  return session;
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

export async function unbanUser(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) return;
  await prisma.user.update({
    where: { id: userId },
    data: { isBanned: false },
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
