import type { Request } from "express";

export const endSession = (req: Request) =>
  new Promise<void>((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) return reject(err);
      resolve();
    });
  });