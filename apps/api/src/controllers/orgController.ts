import type { Request, Response, NextFunction } from "express";
import { prisma } from "@crashlens/db";
import { createOrganizationSchema } from "@crashlens/shared";
import { httpError } from "../middleware/httpError.ts";
import type { OrgMembership } from "../middleware/requireRole.ts";

const publicOrg = { id: true, name: true } as const;

export const createOrg = async (req: Request, res: Response, next: NextFunction) => {
  const parsed = createOrganizationSchema.safeParse(req.body);

  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    return next(httpError(400, message));
  }

  const org = await prisma.organization.create({
    data: {
      name: parsed.data.name,
      memberships: { create: { userId: req.session.userId!, role: "owner" } },
    },
    select: publicOrg,
  });

  res.status(201).json({ ...org, role: "owner" });
};

export const listOrgs = async (req: Request, res: Response) => {
  const memberships = await prisma.membership.findMany({
    where: { userId: req.session.userId! },
    select: { role: true, org: { select: publicOrg } },
    orderBy: { createdAt: "asc" },
  });

  res.json(memberships.map(({ org, role }) => ({ ...org, role })));
};

export const getOrg = async (_req: Request, res: Response) => {
  const { orgId, role } = res.locals.membership as OrgMembership;

  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: orgId },
    select: publicOrg,
  });

  res.json({ ...org, role });
};