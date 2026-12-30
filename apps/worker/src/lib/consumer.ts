import { hostname } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { Prisma, prisma } from "@crashlens/db";
import { eventQueue, queuedEventSchema } from "@crashlens/shared";
import { redis } from "./redis.ts";
import { storeEvent } from "./storeEvent.ts";

const { stream, deadStream, group, field } = eventQueue;
const consumer = `${hostname()}-${process.pid}`;
const retryAfterMs = Number(process.env.WORKER_RETRY_MS) || 30000;
const maxDeliveries = 5;
const batchSize = 50;
const blockMs = 2000;

const ensureGroup = async () => {
  try {
    await redis.xGroupCreate(stream, group, "0", { MKSTREAM: true });
  } catch (error) {
    if (!(error instanceof Error) || !error.message.startsWith("BUSYGROUP")) throw error;
  }
};

const finish = (id: string) => redis.multi().xAck(stream, group, id).xDel(stream, id).exec();

const giveUp = async (id: string, data: string, reason: string) => {
  console.error(`Moving ${id} to ${deadStream}: ${reason}`);
  await redis.xAdd(deadStream, "*", { [field]: data, reason }, {
    TRIM: { strategy: "MAXLEN", strategyModifier: "~", threshold: 1000 },
  });
  await finish(id);
};

const readJson = (data: string) => {
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
};

const handle = async (id: string, data: string) => {
  const parsed = queuedEventSchema.safeParse(readJson(data));

  if (!parsed.success) return giveUp(id, data, "not a valid event");

  try {
    await storeEvent(parsed.data);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      console.warn(`Dropping ${id}: its project no longer exists`);
    } else {
      console.error(`Could not store ${id}, will retry:`, error instanceof Error ? error.message : error);
      return;
    }
  }

  await finish(id);
};

const retryPending = async () => {
  const pending = await redis.xPendingRange(stream, group, "-", "+", batchSize, { IDLE: retryAfterMs });

  for (const { id, deliveriesCounter } of pending) {
    const [message] = await redis.xClaim(stream, group, consumer, retryAfterMs, id);
    const data = message?.message[field]?.toString();

    if (data === undefined) await redis.xAck(stream, group, id);
    else if (deliveriesCounter >= maxDeliveries) await giveUp(id, data, "failed too many times");
    else await handle(id, data);
  }
};

const readNew = async () => {
  const streams = await redis.xReadGroup(group, consumer, { key: stream, id: ">" }, { COUNT: batchSize, BLOCK: blockMs });

  for (const { messages } of streams ?? []) {
    for (const { id, message } of messages) await handle(id, String(message[field]));
  }
};

export const consume = async (signal: AbortSignal) => {
  await ensureGroup();

  while (!signal.aborted) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      await retryPending();
      await readNew();
    } catch (error) {
      console.error("Worker error:", error instanceof Error ? error.message : error);
      await sleep(blockMs);
      await ensureGroup().catch(() => undefined);
    }
  }
};
