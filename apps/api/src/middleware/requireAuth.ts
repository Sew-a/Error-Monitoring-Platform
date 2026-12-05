import type { Request, Response, NextFunction } from "express";
import { httpError } from "./httpError.ts";

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.session.userId) return next(httpError(401, "Not logged in"));
  next();
};