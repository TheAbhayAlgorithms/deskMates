"use server";

import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { z } from "zod";
import { consumeRateLimit } from "@/lib/rate-limit";

const createRoomSchema = z.object({
  name: z.string().trim().min(2).max(60),
  topic: z.string().trim().min(2).max(120),
  maxParticipants: z.coerce.number().int().min(2).max(8).default(6),
});

function slugify(value: string) {
  const base = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  return base || "study-room";
}

export async function createRoom(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/signin");
  }
  if (!session.user.onboarded) {
    redirect("/onboarding");
  }
  if (session.user.isBanned) {
    redirect("/signin?error=banned");
  }
  const rateLimit = consumeRateLimit(`room-create:${session.user.id}`, 3, 60_000);
  if (!rateLimit.allowed) {
    redirect(`/?error=${encodeURIComponent("Too many room creation attempts. Please wait.")}`);
  }

  const result = createRoomSchema.safeParse({
    name: formData.get("name"),
    topic: formData.get("topic"),
    maxParticipants: formData.get("maxParticipants") || 6,
  });

  if (!result.success) {
    redirect(`/?error=${encodeURIComponent(result.error.issues[0].message)}`);
  }

  const existing = await prisma.room.findFirst({
    where: {
      creatorId: session.user.id,
      isPermanent: false,
    },
  });

  if (existing) {
    redirect(`/?error=${encodeURIComponent("You already have one created room.")}`);
  }

  const baseSlug = slugify(result.data.name);
  let slug = baseSlug;
  let suffix = 1;

  while (await prisma.room.findUnique({ where: { slug }, select: { id: true } })) {
    const suffixText = `-${suffix}`;
    slug = `${baseSlug.slice(0, 48 - suffixText.length)}${suffixText}`;
    suffix += 1;
  }

  const room = await prisma.room.create({
    data: {
      slug,
      name: result.data.name,
      topic: result.data.topic,
      maxParticipants: result.data.maxParticipants,
      creatorId: session.user.id,
      isPermanent: false,
      micDisabled: false,
    },
  });

  redirect(`/room/${room.slug}`);
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
