import type { Request, Response, NextFunction } from "express";
import type { HttpError } from "./httpError.ts";

const notFound = (req: Request, _res: Response, next: NextFunction) => {
  const error: HttpError = new Error(`Route ${req.originalUrl} not found`);
  error.status = 404;
  next(error);
};

export default notFound;
