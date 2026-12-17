import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      isBanned: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    isBanned?: boolean;
  }
}
