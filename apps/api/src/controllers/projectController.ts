import type { Request, Response, NextFunction } from "express";
import { prisma } from "@crashlens/db";
import { createProjectSchema } from "@crashlens/shared";
import { httpError } from "../middleware/httpError.ts";
import { createPublicKey } from "../lib/publicKey.ts";
import type { OrgMembership } from "../middleware/requireRole.ts";

const publicProject = {
  id: true,
  name: true,
  platform: true,
  publicKey: true,
  createdAt: true,
} as const;

export const createProject = async (req: Request, res: Response, next: NextFunction) => {
  const parsed = createProjectSchema.safeParse(req.body);

  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    return next(httpError(400, message));
  }

  const { orgId } = res.locals.membership as OrgMembership;

  const project = await prisma.project.create({
    data: { ...parsed.data, orgId, publicKey: createPublicKey() },
    select: publicProject,
  });

  res.status(201).json(project);
};

export const listProjects = async (_req: Request, res: Response) => {
  const { orgId } = res.locals.membership as OrgMembership;

  const projects = await prisma.project.findMany({
    where: { orgId },
    select: publicProject,
    orderBy: { createdAt: "asc" },
  });

  res.json(projects);
};
