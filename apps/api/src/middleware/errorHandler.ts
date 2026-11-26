import type { Request, Response, NextFunction } from "express";
import type { HttpError } from "./httpError.ts";

// Express knows this is the error handler because it takes four arguments.
const errorHandler = (err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.status ?? 500;

  // 4xx: the client did something wrong, so the message is safe to show.
  // 5xx: our bug; log the details and keep them out of the response.
  if (status >= 500) console.error(err.stack);
  const msg = status >= 500 ? "Internal Server Error" : err.message;

  res.status(status).json({ msg });
};

export default errorHandler;
