import { RoomServiceClient } from "livekit-server-sdk";

export function getRoomServiceClient() {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!url || !apiKey || !apiSecret) {
    throw new Error("LiveKit environment variables are not configured.");
  }

  const httpUrl = url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
  return new RoomServiceClient(httpUrl, apiKey, apiSecret);
}
