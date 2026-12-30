import { eventQueue } from "@crashlens/shared";
import type { QueuedEvent } from "@crashlens/shared";
import { redis } from "./redis.ts";

export const enqueue = async (events: QueuedEvent[]) => {
  const transaction = redis.multi();

  for (const event of events) {
    transaction.xAdd(eventQueue.stream, "*", { [eventQueue.field]: JSON.stringify(event) }, {
      TRIM: { strategy: "MAXLEN", strategyModifier: "~", threshold: eventQueue.maxLength },
    });
  }

  await transaction.exec();
};
