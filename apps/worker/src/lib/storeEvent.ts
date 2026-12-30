import { prisma } from "@crashlens/db";
import type { QueuedEvent } from "@crashlens/shared";

export const storeEvent = async ({ id, projectId, event }: QueuedEvent) => {
  const { timestamp, error, context, breadcrumbs, mechanism, release } = event;

  await prisma.event.createMany({
    data: [
      {
        id,
        projectId,
        timestamp: new Date(timestamp),
        stack: error,
        context: { ...context, mechanism, release, breadcrumbs },
      },
    ],
    skipDuplicates: true,
  });
};
