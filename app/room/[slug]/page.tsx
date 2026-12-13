import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { StudyRoom } from "@/components/StudyRoom";

export const instant = false;

export default async function RoomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  if (!session.user.onboarded) redirect("/onboarding");
  if (session.user.isBanned) redirect("/signin?error=banned");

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
      displayName={session.user.name ?? "Student"}
      userId={session.user.id}
    />
  );
}
