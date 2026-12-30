import type { Request, Response, NextFunction } from "express";
import { Prisma, prisma } from "@crashlens/db";
import { addMemberSchema, changeRoleSchema, idSchema } from "@crashlens/shared";
import { httpError } from "../middleware/httpError.ts";
import { hasRole } from "../middleware/requireRole.ts";
import type { OrgMembership } from "../middleware/requireRole.ts";

const publicMember = {
  userId: true,
  role: true,
  user: { select: { email: true, name: true } },
} as const;

type MemberRow = Prisma.MembershipGetPayload<{ select: typeof publicMember }>;

const toMember = ({ userId, role, user }: MemberRow) => ({
  userId,
  role,
  email: user.email,
  name: user.name,
});

const ownerRequired = "An organization needs an owner";

const isWriteConflict = (error: unknown) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2034";
  }
  if (!(error instanceof Error) || error.name !== "DriverAdapterError") {
    return false;
  }
  const cause = error.cause as { kind?: string } | undefined;
  return cause?.kind === "TransactionWriteConflict";
};

const inSerializable = async <T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) => {
  try {
    return await prisma.$transaction(work, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (isWriteConflict(error)) throw httpError(409, "Please try again");
    throw error;
  }
};

const readCaller = async (
  tx: Prisma.TransactionClient,
  { userId, orgId }: OrgMembership,
) => {
  const caller = await tx.membership.findUnique({
    where: { userId_orgId: { userId, orgId } },
    select: { userId: true, role: true },
  });

  if (!caller) throw httpError(404, "Organization not found");
  return caller;
};

const readTarget = async (
  tx: Prisma.TransactionClient,
  userId: string,
  orgId: string,
) => {
  const target = await tx.membership.findUnique({
    where: { userId_orgId: { userId, orgId } },
    select: { userId: true, role: true },
  });

  if (!target) throw httpError(404, "Member not found");
  return target;
};

const isOnlyOwner = async (tx: Prisma.TransactionClient, orgId: string) =>
  (await tx.membership.count({ where: { orgId, role: "owner" } })) === 1;

export const listMembers = async (_req: Request, res: Response) => {
  const { orgId } = res.locals.membership as OrgMembership;

  const members = await prisma.membership.findMany({
    where: { orgId },
    select: publicMember,
    orderBy: { createdAt: "asc" },
  });
  res.json(members.map(toMember));
};

export const addMember = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const parsed = addMemberSchema.safeParse(req.body);

  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => issue.message)
      .join(", ");
    return next(httpError(400, message));
  }

  const caller = res.locals.membership as OrgMembership;

  const { email, role } = parsed.data;

  if (role === "owner" && caller.role !== "owner") {
    return next(httpError(403, "Only owners can add other owners"));
  }

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  if (!user) return next(httpError(404, "User not found"));

  try {
    const member = await prisma.membership.create({
      data: { userId: user.id, orgId: caller.orgId, role },
      select: publicMember,
    });

    res.status(201).json(toMember(member));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return next(
        httpError(409, "User is already a member of this organization"),
      );
    }
    next(error);
  }
};

export const changeRole = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const userId = idSchema.safeParse(req.params.userId);

  if (!userId.success) return next(httpError(404, "Member not found"));

  const parsed = changeRoleSchema.safeParse(req.body);

  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => issue.message)
      .join(", ");
    return next(httpError(400, message));
  }

  const membership = res.locals.membership as OrgMembership;
  const { orgId } = membership;
  const { role } = parsed.data;

  const member = await inSerializable(async (tx) => {
    const caller = await readCaller(tx, membership);

    if (!hasRole(caller.role, "admin")) throw httpError(403, "Not allowed");

    const target = await readTarget(tx, userId.data, orgId);
    const involvesOwner = target.role === "owner" || role === "owner";

    if (involvesOwner && caller.role !== "owner") {
      throw httpError(403, "Only owners can grant or change the owner role");
    }

    const isDemotion = target.role === "owner" && role !== "owner";

    if (isDemotion && (await isOnlyOwner(tx, orgId))) {
      throw httpError(409, ownerRequired);
    }

    return tx.membership.update({
      where: { userId_orgId: { userId: target.userId, orgId } },
      data: { role },
      select: publicMember,
    });
  });

  res.json(toMember(member));
};

export const removeMember = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const userId = idSchema.safeParse(req.params.userId);

  if (!userId.success) return next(httpError(404, "Member not found"));

  const membership = res.locals.membership as OrgMembership;
  const { orgId } = membership;

  await inSerializable(async (tx) => {
    const caller = await readCaller(tx, membership);
    const isSelf = caller.userId === userId.data.toLowerCase();

    if (!isSelf && !hasRole(caller.role, "admin")) {
      throw httpError(403, "Not allowed");
    }

    const target = await readTarget(tx, userId.data, orgId);

    if (target.role === "owner" && caller.role !== "owner") {
      throw httpError(403, "Only owners can remove other owners");
    }

    if (target.role === "owner" && (await isOnlyOwner(tx, orgId))) {
      throw httpError(409, ownerRequired);
    }

    await tx.membership.delete({
      where: { userId_orgId: { userId: target.userId, orgId } },
    });
  });

  res.sendStatus(204);
};
