import colors from "colors";
import type { Request, Response, NextFunction } from "express";

const methodColors: Record<string, (text: string) => string> = {
  GET: colors.green,
  POST: colors.blue,
  PUT: colors.yellow,
  DELETE: colors.red,
};

const logger = (req: Request, _res: Response, next: NextFunction) => {
  const color = methodColors[req.method] ?? colors.white;
  console.log(color(`LOGGER: ${req.method} ${req.protocol} ${req.url}`));
  next();
};

export default logger;
