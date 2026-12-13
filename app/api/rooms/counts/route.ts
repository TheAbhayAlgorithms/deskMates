import { getRoomServiceClient } from "@/lib/livekit";
import { NextResponse } from "next/server";

export async function GET() {
  if (
    !process.env.LIVEKIT_URL ||
    !process.env.LIVEKIT_API_KEY ||
    !process.env.LIVEKIT_API_SECRET
  ) {
    return NextResponse.json(
      { error: "Live counts are unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const roomService = getRoomServiceClient();
    const rooms = await roomService.listRooms();
    const counts = Object.fromEntries(
      await Promise.all(
        rooms.map(async (room) => {
          let names: string[] = [];

          try {
            const participants = await roomService.listParticipants(room.name);
            names = participants.map(
              (participant) => participant.name || participant.identity,
            );
          } catch (error) {
            console.error(`Failed to list participants in ${room.name}:`, error);
          }

          return [
            room.name,
            {
              count: room.numParticipants,
              names,
            },
          ];
        }),
      ),
    );

    return NextResponse.json({ rooms: counts }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (
      !(error instanceof Error && error.message === "LIVEKIT_CONFIGURATION_MISSING")
    ) {
      console.error("Failed to load LiveKit room counts:", error);
    }
    return NextResponse.json(
      { error: "Live counts are unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
