import { test } from "node:test";
import assert from "node:assert/strict";
import { eventBatchSchema, eventLimits } from "@crashlens/shared";
import type { CrashEvent } from "@crashlens/shared";
import { createTransport, toBodies } from "../src/transport.ts";

const event: CrashEvent = {
  timestamp: new Date().toISOString(),
  mechanism: "manual",
  error: { type: "Error", message: "boom" },
  breadcrumbs: [],
  context: { url: "http://localhost/", userAgent: "test", language: "en", viewport: { width: 1, height: 1 } },
};

test("splits a queue into batches the server accepts", () => {
  const bodies = toBodies(Array(45).fill(event));
  assert.equal(bodies.length, 3);
  for (const body of bodies) assert.equal(eventBatchSchema.safeParse(JSON.parse(body)).success, true);
});

test("keeps every body under the beacon limit", () => {
  const large = { ...event, error: { type: "Error", message: "boom", stack: "é".repeat(eventLimits.errorStack) } };
  const bodies = toBodies(Array(10).fill(large));
  for (const body of bodies) assert.ok(Buffer.byteLength(body) <= eventLimits.beaconBytes);
});

test("sends queued events once", async () => {
  const sent: string[] = [];
  const transport = createTransport({ send: async (body) => sent.push(body), beacon: () => false });
  transport.add(event);
  await transport.flush();
  await transport.flush();
  assert.equal(sent.length, 1);
});

test("uses the beacon on unload and ignores a failing server", async () => {
  const beaconed: string[] = [];
  const transport = createTransport({
    send: async () => Promise.reject(new Error("offline")),
    beacon: (body) => beaconed.push(body) > 0,
  });
  transport.add(event);
  transport.flushOnUnload();
  transport.add(event);
  await transport.flush();
  assert.equal(beaconed.length, 1);
});
