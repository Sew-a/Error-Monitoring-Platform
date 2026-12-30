import type { Request, Response, NextFunction } from "express";
import { Prisma, prisma } from "@crashlens/db";
import { logInSchema, signUpSchema } from "@crashlens/shared";
import { httpError } from "../middleware/httpError.ts";
import { SESSION_COOKIE } from "../middleware/session.ts";
import { hashPassword, verifyPassword } from "../lib/password.ts";
import { startSession } from "../lib/startSession.ts";
import { endSession } from "../lib/endSession.ts";

const publicUser = { id: true, email: true, name: true } as const;

const dummyHash = await hashPassword("no-user-has-this-password");

export const signUp = async (req: Request, res: Response, next: NextFunction) => {
  const parsed = signUpSchema.safeParse(req.body);

  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    return next(httpError(400, message));
  }

  const { email, password, name } = parsed.data;
  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: { email, passwordHash, name },
      select: publicUser,
    });

    await startSession(req, user.id);

    res.status(201).json(user);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return next(httpError(409, "Email already exists"));
    }
    next(err);
  }
};

export const logIn = async (req: Request, res: Response, next: NextFunction) => {
  const parsed = logInSchema.safeParse(req.body);

  if (!parsed.success) return next(httpError(400, "Email and password are required"));

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...publicUser, passwordHash: true },
  });

  const passwordMatches = await verifyPassword(password, user?.passwordHash ?? dummyHash);

  if (!user?.passwordHash || !passwordMatches) return next(httpError(401, "Invalid email or password"));

  await startSession(req, user.id);

  res.json({ id: user.id, email: user.email, name: user.name });
};

export const logOut = async (req: Request, res: Response) => {
  await endSession(req);
  res.clearCookie(SESSION_COOKIE);
  res.sendStatus(204);
};

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
  const user = await prisma.user.findUnique({
    where: { id: req.session.userId! },
    select: publicUser,
  });

  if (!user) {
    await endSession(req);
    return next(httpError(401, "Not logged in"));
  }

  res.json(user);
};