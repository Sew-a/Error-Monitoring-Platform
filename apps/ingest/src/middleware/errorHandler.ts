import type { Request, Response, NextFunction } from "express";
import type { HttpError } from "./httpError.ts";

const errorHandler = (err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.status ?? 503;

  if (status >= 500) console.error(err.stack);
  const msg = status >= 500 ? "Service unavailable" : err.message;

  res.status(status).json({ msg });
};

export default errorHandler;
