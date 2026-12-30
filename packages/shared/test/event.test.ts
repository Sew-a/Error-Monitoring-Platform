import { test } from "node:test";
import assert from "node:assert/strict";
import { eventBatchSchema, eventLimits, eventSchema } from "../src/index.ts";

const event = {
  timestamp: new Date().toISOString(),
  mechanism: "onerror",
  error: { type: "TypeError", message: "x is not a function" },
  breadcrumbs: [],
  context: { url: "http://localhost/", userAgent: "test", language: "en", viewport: { width: 1, height: 1 } },
};

test("accepts a minimal event", () => {
  assert.equal(eventSchema.safeParse(event).success, true);
});

test("removes NUL characters, which Postgres cannot store", () => {
  const parsed = eventSchema.parse({ ...event, error: { type: "Error", message: "a\0b" } });
  assert.equal(parsed.error.message, "ab");
});

test("rejects an oversized message", () => {
  const message = "x".repeat(eventLimits.errorMessage + 1);
  assert.equal(eventSchema.safeParse({ ...event, error: { type: "Error", message } }).success, false);
});

test("rejects an empty or oversized batch", () => {
  assert.equal(eventBatchSchema.safeParse({ events: [] }).success, false);
  const events = Array(eventLimits.batch + 1).fill(event);
  assert.equal(eventBatchSchema.safeParse({ events }).success, false);
});

test("replaces half of a surrogate pair, which Postgres cannot store", () => {
  const parsed = eventSchema.parse({ ...event, error: { type: "Error", message: "a\ud83d😀" } });
  assert.equal(parsed.error.message, "a\uFFFD😀");
});

test("rejects a timestamp Postgres cannot store", () => {
  assert.equal(eventSchema.safeParse({ ...event, timestamp: "0000-01-01T00:00:00Z" }).success, false);
});
