import { z } from "zod";
import { emailSchema, nameSchema } from "./user.ts";

export const idSchema = z.uuid();

export const roleSchema = z.enum(["owner", "admin", "member"]);

export const createOrganizationSchema = z.object({
  name: nameSchema,
});

export const addMemberSchema = z.object({
  email: emailSchema,
  role: roleSchema.default("member"),
});

export const changeRoleSchema = z.object({
  role: roleSchema,
});

export type Role = z.infer<typeof roleSchema>;
