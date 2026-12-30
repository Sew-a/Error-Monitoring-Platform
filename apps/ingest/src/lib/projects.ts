import { prisma } from "@crashlens/db";
import { redis } from "./redis.ts";

export type IngestProject = { projectId: string; orgId: string; plan: string };

const keyPattern = /^[a-z]{2,8}_[0-9a-f]{32}$/;
const foundSeconds = 60;
const missingSeconds = 10;

export const findProject = async (key: string): Promise<IngestProject | null> => {
  if (!keyPattern.test(key)) return null;

  const cacheKey = `ingest:key:${key}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const row = await prisma.project.findUnique({
    where: { publicKey: key },
    select: { id: true, orgId: true, org: { select: { plan: true } } },
  });
  const project = row ? { projectId: row.id, orgId: row.orgId, plan: row.org.plan } : null;

  await redis.set(cacheKey, JSON.stringify(project), {
    expiration: { type: "EX", value: project ? foundSeconds : missingSeconds },
  });

  return project;
};
