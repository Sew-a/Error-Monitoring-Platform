import type { Request, Response, NextFunction } from "express";
import { findProject } from "../lib/projects.ts";
import { httpError } from "./httpError.ts";

export const requireKey = async (req: Request, res: Response, next: NextFunction) => {
  const { key } = req.query;
  const project = typeof key === "string" ? await findProject(key) : null;

  if (!project) return next(httpError(401, "Unknown project key"));

  res.locals.project = project;
  next();
};
