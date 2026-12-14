import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consumeRateLimit } from "@/lib/rate-limit";

const reportSchema = z.object({
  reportedId: z.string().cuid(),
  roomId: z.string().cuid(),
  reason: z.enum([
    "Harassment",
    "Inappropriate behaviour",
    "Recording without consent",
    "Nudity or sexual content",
    "Other",
  ]),
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to report a participant." }, { status: 401 });
  }
  if (!session.user.onboarded || session.user.isBanned) {
    return NextResponse.json({ error: "You cannot submit reports." }, { status: 403 });
  }
  const rateLimit = consumeRateLimit(`report:${session.user.id}`, 5, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many reports. Please wait and try again." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid report." }, { status: 400 });
  }

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid report." }, { status: 400 });
  }
  if (parsed.data.reportedId === session.user.id) {
    return NextResponse.json({ error: "You cannot report yourself." }, { status: 400 });
  }

  const [reportedUser, room] = await Promise.all([
    prisma.user.findUnique({ where: { id: parsed.data.reportedId } }),
    prisma.room.findUnique({ where: { id: parsed.data.roomId } }),
  ]);
  if (!reportedUser || reportedUser.isBanned || !room) {
    return NextResponse.json({ error: "Participant or room not found." }, { status: 404 });
  }

  await prisma.report.create({
    data: {
      reporterId: session.user.id,
      reportedId: parsed.data.reportedId,
      roomId: room.id,
      reason: parsed.data.reason,
      note: parsed.data.note || null,
    },
  });

  return NextResponse.json({ success: true });
}
