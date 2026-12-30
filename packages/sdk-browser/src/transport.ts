import type { CrashEvent } from "@crashlens/shared";
import { eventLimits } from "@crashlens/shared/limits";

type Options = {
  send: (body: string) => Promise<unknown>;
  beacon: (body: string) => boolean;
  delayMs?: number;
};

const maxQueued = 100;

const size = (value: string) => new TextEncoder().encode(value).length;

const encode = (events: CrashEvent[]) => JSON.stringify({ events });

const shrink = (event: CrashEvent): CrashEvent => {
  if (size(encode([event])) <= eventLimits.beaconBytes) return event;

  const lighter = { ...event, breadcrumbs: [] };
  if (size(encode([lighter])) <= eventLimits.beaconBytes) return lighter;

  return { ...lighter, error: { ...lighter.error, stack: lighter.error.stack?.slice(0, 4000) } };
};

export const toBodies = (events: CrashEvent[]) => {
  const bodies: string[] = [];
  let batch: CrashEvent[] = [];

  for (const event of events.map(shrink)) {
    const next = [...batch, event];
    const tooBig = next.length > eventLimits.batch || size(encode(next)) > eventLimits.beaconBytes;

    if (tooBig && batch.length > 0) {
      bodies.push(encode(batch));
      batch = [event];
    } else {
      batch = next;
    }
  }

  if (batch.length > 0) bodies.push(encode(batch));
  return bodies;
};

export const createTransport = ({ send, beacon, delayMs = 1000 }: Options) => {
  let queue: CrashEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const drain = () => {
    clearTimeout(timer);
    timer = undefined;
    const bodies = toBodies(queue);
    queue = [];
    return bodies;
  };

  const flush = async () => {
    await Promise.all(drain().map((body) => send(body).catch(() => undefined)));
  };

  const flushOnUnload = () => {
    for (const body of drain()) {
      if (!beacon(body)) send(body).catch(() => undefined);
    }
  };

  const add = (event: CrashEvent) => {
    if (queue.length >= maxQueued) return;
    queue.push(event);
    if (queue.length >= eventLimits.batch) void flush();
    else timer ??= setTimeout(() => void flush(), delayMs);
  };

  return { add, flush, flushOnUnload };
};
