import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      onboarded: boolean;
      isBanned: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    onboardedAt?: Date | null;
    isBanned?: boolean;
  }
}
