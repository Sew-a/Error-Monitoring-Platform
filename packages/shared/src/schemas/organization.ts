import {z} from "zod";

export const roleSchema = z.enum(["owner", "member", "admin"]);

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

export type Role = z.infer<typeof roleSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;