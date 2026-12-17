import { RoomServiceClient } from "livekit-server-sdk";

export function getRoomServiceClient() {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();

  if (!url || !apiKey || !apiSecret) {
    throw new Error("LIVEKIT_CONFIGURATION_MISSING");
  }

  const httpUrl = url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
  return new RoomServiceClient(httpUrl, apiKey, apiSecret);
}
