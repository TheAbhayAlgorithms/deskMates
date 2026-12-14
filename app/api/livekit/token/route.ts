import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getRoomServiceClient } from "@/lib/livekit";
import { AccessToken, TrackSource } from "livekit-server-sdk";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consumeRateLimit } from "@/lib/rate-limit";

const tokenSchema = z.object({
  slug: z.string().trim().min(1).max(80),
  studyGoal: z.string().trim().max(60).optional(),
});

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to join a room." }, { status: 401 });
  }
  if (!session.user.onboarded) {
    return NextResponse.json({ error: "Complete onboarding before joining." }, { status: 403 });
  }
  if (session.user.isBanned) {
    return NextResponse.json({ error: "This account is banned." }, { status: 403 });
  }
  const rateLimit = consumeRateLimit(`token:${session.user.id}`, 10, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many join attempts. Please wait and try again." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid room request." }, { status: 400 });
  }

  const parsed = tokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid room request." }, { status: 400 });
  }

  const room = await prisma.room.findUnique({
    where: { slug: parsed.data.slug },
  });
  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  try {
    const roomService = getRoomServiceClient();
    await roomService.createRoom({
      name: room.slug,
      maxParticipants: room.maxParticipants,
      emptyTimeout: room.isPermanent ? 60 * 60 : 15 * 60,
    });

    const liveRooms = await roomService.listRooms([room.slug]);
    const liveRoom = liveRooms[0];
    const liveCount = liveRoom?.numParticipants ?? 0;
    if (liveCount >= room.maxParticipants) {
      return NextResponse.json({ error: "This room is full." }, { status: 409 });
    }
    await prisma.room.update({
      where: { id: room.id },
      data: { lastActiveAt: new Date() },
    });

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { displayName: true },
    });

    const token = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      {
        identity: session.user.id,
        name: user?.displayName ?? "Student",
        ttl: 600,
        metadata: JSON.stringify({ studyGoal: parsed.data.studyGoal ?? "" }),
      },
    );

    token.addGrant({
      roomJoin: true,
      room: room.slug,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: room.micDisabled
        ? [TrackSource.CAMERA]
        : [TrackSource.CAMERA, TrackSource.MICROPHONE],
      canUpdateOwnMetadata: true,
    });

    return NextResponse.json({
      token: await token.toJwt(),
      livekitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL,
      roomName: room.slug,
      micDisabled: room.micDisabled,
    });
  } catch (error) {
    if (
      !(error instanceof Error && error.message === "LIVEKIT_CONFIGURATION_MISSING")
    ) {
      console.error("Failed to create LiveKit token:", error);
    }
    return NextResponse.json(
      { error: "Unable to join this room. Please try again." },
      { status: 503 },
    );
  }
}
