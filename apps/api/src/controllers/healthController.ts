import type { Request, Response } from "express";

// @desc   Check that the API is up
// @route  GET /api/health
export const getHealth = (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
};
