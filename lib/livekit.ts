import { RoomServiceClient } from "livekit-server-sdk";

export function cleanEnv(value: string | undefined): string {
  return (value ?? "").trim().replace(/^["']|["']$/g, "");
}

export function getRoomServiceClient() {
  const url = cleanEnv(process.env.LIVEKIT_URL);
  const apiKey = cleanEnv(process.env.LIVEKIT_API_KEY);
  const apiSecret = cleanEnv(process.env.LIVEKIT_API_SECRET);

  if (!url || !apiKey || !apiSecret) {
    throw new Error("LIVEKIT_CONFIGURATION_MISSING");
  }

  const httpUrl = url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
  return new RoomServiceClient(httpUrl, apiKey, apiSecret);
}
