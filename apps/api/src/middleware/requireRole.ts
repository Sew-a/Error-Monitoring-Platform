import type { Request, Response, NextFunction } from "express";
import { prisma } from "@crashlens/db";
import { idSchema } from "@crashlens/shared";
import type { Role } from "@crashlens/shared";
import { httpError } from "./httpError.ts";

export type OrgMembership = { userId: string; orgId: string; role: Role };

const rank: Record<Role, number> = { member: 1, admin: 2, owner: 3 };

export const hasRole = (role: Role, minimum: Role) => rank[role] >= rank[minimum];

export const requireRole = (minimum: Role) => async (req: Request, res: Response, next: NextFunction) => {
  const orgId = idSchema.safeParse(req.params.orgId);

  if (!orgId.success) return next(httpError(404, "Organization not found"));

  const membership = await prisma.membership.findUnique({
    where: { userId_orgId: { userId: req.session.userId!, orgId: orgId.data } },
    select: { userId: true, orgId: true, role: true },
  });

  if (!membership) return next(httpError(404, "Organization not found"));
  if (!hasRole(membership.role, minimum)) return next(httpError(403, "Not allowed"));

  res.locals.membership = membership;
  next();
};