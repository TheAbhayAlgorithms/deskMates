import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { StudyRoom } from "@/components/StudyRoom";

export const instant = false;

export default async function RoomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  if (user.isBanned) redirect("/signin?error=banned");

  const { slug } = await params;
  const room = await prisma.room.findUnique({ where: { slug } });
  if (!room) redirect("/?error=Room%20not%20found");

  return (
    <StudyRoom
      slug={room.slug}
      roomId={room.id}
      name={room.name}
      topic={room.topic}
      micDisabled={room.micDisabled}
      displayName={user.displayName ?? user.username}
      userId={user.id}
    />
  );
}
