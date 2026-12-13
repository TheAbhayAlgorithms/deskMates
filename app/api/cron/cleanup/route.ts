import { prisma } from "@/lib/prisma";
import { getRoomServiceClient } from "@/lib/livekit";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const candidates = await prisma.room.findMany({
    where: {
      isPermanent: false,
      lastActiveAt: { lt: cutoff },
    },
  });

  const roomService = getRoomServiceClient();
  let deleted = 0;

  for (const room of candidates) {
    try {
      const liveRooms = await roomService.listRooms([room.slug]);
      if ((liveRooms[0]?.numParticipants ?? 0) === 0) {
        await roomService.deleteRoom(room.slug);
        await prisma.room.delete({ where: { id: room.id } });
        deleted += 1;
      }
    } catch (error) {
      console.error(`Failed to clean room ${room.slug}:`, error);
    }
  }

  return NextResponse.json({ deleted });
}
