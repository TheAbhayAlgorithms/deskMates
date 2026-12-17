"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { redirect } from "next/navigation";

export async function startDirectCall(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }
  if (session.user.isBanned) {
    redirect("/signin?error=banned");
  }

  const targetUserId = String(formData.get("targetUserId") ?? "").trim();
  if (!targetUserId || targetUserId === session.user.id) {
    redirect("/calls");
  }

  const rateLimit = consumeRateLimit(`direct-call:${session.user.id}`, 10, 60_000);
  if (!rateLimit.allowed) {
    redirect(`/calls?error=${encodeURIComponent("Too many call attempts. Please wait.")}`);
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, email: true, isBanned: true },
  });
  if (!targetUser || targetUser.isBanned) {
    redirect(`/calls?error=${encodeURIComponent("User is not available.")}`);
  }

  const pair = [session.user.id, targetUser.id].sort();
  const slug = `call-${pair[0].slice(-12)}-${pair[1].slice(-12)}`;
  const callerLabel = session.user.name ?? session.user.email ?? "Student";
  const calleeLabel = targetUser.name ?? targetUser.email ?? "Student";
  const roomName = `${callerLabel} & ${calleeLabel}`.slice(0, 60);

  const room = await prisma.room.upsert({
    where: { slug },
    update: { lastActiveAt: new Date() },
    create: {
      slug,
      name: roomName,
      topic: "Direct call",
      maxParticipants: 2,
      isPermanent: false,
      micDisabled: false,
      creatorId: session.user.id,
    },
  });

  await prisma.callHistory.create({
    data: {
      callerId: session.user.id,
      calleeId: targetUser.id,
      roomSlug: room.slug,
      roomName: room.name,
    },
  });

  redirect(`/room/${room.slug}`);
}
