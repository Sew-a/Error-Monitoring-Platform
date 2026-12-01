import { randomBytes } from "node:crypto";
import { prisma } from "../src/index.ts";

try {
  const user = await prisma.user.upsert({
    where: { email: "dev@crashlens.local" },
    update: {},
    create: { email: "dev@crashlens.local", name: "Dev User" },
  });

  const existing = await prisma.organization.findFirst({
    where: { name: "Demo Org" },
  });
  if (existing) {
    console.log("Already seeded, skipping");
  } else {
    const org = await prisma.organization.create({
      data: {
        name: "Demo Org",
        memberships: { create: { userId: user.id, role: "owner" } },
        projects: {
          create: {
            name: "Demo App",
            publicKey: "cl_" + randomBytes(16).toString("hex"),
          },
        },
      },
      include: { projects: true },
    });

    console.log("Seeded:", user.email, org.name, org.projects[0].publicKey);
    await prisma.$disconnect();
  }
} catch (err) {
  console.error("Error seeding database:", err);
  await prisma.$disconnect();
  process.exit(1);
} finally {
  await prisma.$disconnect();
}
