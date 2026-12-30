import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { eventBatchSchema } from "@crashlens/shared";
import { enqueue } from "../lib/enqueue.ts";
import { reserve } from "../lib/limits.ts";
import type { IngestProject } from "../lib/projects.ts";
import { httpError } from "../middleware/httpError.ts";

const readJson = (body: unknown) => {
  try {
    return JSON.parse(String(body));
  } catch {
    return undefined;
  }
};

export const acceptEvents = async (req: Request, res: Response, next: NextFunction) => {
  const parsed = eventBatchSchema.safeParse(readJson(req.body));

  if (!parsed.success) return next(httpError(400, "Invalid event batch"));

  const project = res.locals.project as IngestProject;
  const { events } = parsed.data;
  const result = await reserve(project, events.length);

  if (!result.ok) {
    res.set("Retry-After", String(result.retryAfter));
    return next(httpError(429, result.message));
  }

  await enqueue(events.map((event) => ({ id: randomUUID(), projectId: project.projectId, event })));

  res.status(202).json({ accepted: events.length });
};
