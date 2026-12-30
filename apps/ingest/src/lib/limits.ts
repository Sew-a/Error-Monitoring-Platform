import { redis } from "./redis.ts";
import type { IngestProject } from "./projects.ts";

const eventsPerMinute = 600;
const monthlyQuotas: Record<string, number> = { free: 10000 };
const rateTtlSeconds = 120;
const quotaTtlSeconds = 60 * 60 * 24 * 40;

const reserveScript = `
local count = tonumber(ARGV[1])
if tonumber(redis.call('GET', KEYS[1]) or '0') + count > tonumber(ARGV[2]) then return 'rate' end
local quota = tonumber(ARGV[3])
if quota >= 0 and tonumber(redis.call('GET', KEYS[2]) or '0') + count > quota then return 'quota' end
redis.call('INCRBY', KEYS[1], count)
redis.call('EXPIRE', KEYS[1], ARGV[4])
redis.call('INCRBY', KEYS[2], count)
redis.call('EXPIRE', KEYS[2], ARGV[5])
return 'ok'
`;

export const reserve = async ({ projectId, orgId, plan }: IngestProject, count: number) => {
  const now = new Date();
  const minute = Math.floor(now.getTime() / 60000);
  const month = now.toISOString().slice(0, 7);

  const result = await redis.eval(reserveScript, {
    keys: [`rate:${projectId}:${minute}`, `quota:${orgId}:${month}`],
    arguments: [count, eventsPerMinute, monthlyQuotas[plan] ?? -1, rateTtlSeconds, quotaTtlSeconds].map(String),
  });

  if (result === "ok") return { ok: true } as const;

  if (result === "rate") {
    const retryAfter = Math.ceil(((minute + 1) * 60000 - now.getTime()) / 1000);
    return { ok: false, retryAfter, message: "Too many events" } as const;
  }

  const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const retryAfter = Math.ceil((nextMonth - now.getTime()) / 1000);
  return { ok: false, retryAfter, message: "Monthly event quota exceeded" } as const;
};
