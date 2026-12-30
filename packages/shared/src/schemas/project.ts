import { z } from "zod";
import { nameSchema } from "./user.ts";

export const platformSchema = z.enum(["javascript", "react"]);

export const createProjectSchema = z.object({
  name: nameSchema,
  platform: platformSchema.default("javascript"),
});

export type Platform = z.infer<typeof platformSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;