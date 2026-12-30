import { prisma } from "@crashlens/db";
import { consume } from "./lib/consumer.ts";
import { redis } from "./lib/redis.ts";

const stop = new AbortController();

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => stop.abort());
}

await redis.connect();
console.log("Worker is waiting for events");

await consume(stop.signal);

await redis.close();
await prisma.$disconnect();
