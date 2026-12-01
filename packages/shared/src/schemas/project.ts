import { z } from "zod";

export const platformSchema = z.enum(["javascript", "react"]);

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(100),
  platform: platformSchema.default("javascript"),
});

export type Platform = z.infer<typeof platformSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;