import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const rooms = [
    {
      slug: "general-study",
      name: "General Study",
      topic: "A quiet place to get work done",
      maxParticipants: 6,
      isPermanent: true,
      micDisabled: false,
    },
    {
      slug: "silent-study",
      name: "Silent Study",
      topic: "Cameras on, microphones off",
      maxParticipants: 6,
      isPermanent: true,
      micDisabled: true,
    },
    {
      slug: "exam-prep",
      name: "Exam Prep",
      topic: "Study for upcoming exams",
      maxParticipants: 6,
      isPermanent: true,
      micDisabled: false,
    },
    {
      slug: "coding",
      name: "Coding",
      topic: "Build, debug, and learn together",
      maxParticipants: 6,
      isPermanent: true,
      micDisabled: false,
    },
  ];

  for (const room of rooms) {
    await prisma.room.upsert({
      where: { slug: room.slug },
      update: room,
      create: room,
    });
  }

  console.log(`Seeded ${rooms.length} permanent rooms.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
