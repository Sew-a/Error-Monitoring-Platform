import { randomBytes } from "node:crypto";

export const createPublicKey = () => `pk_${randomBytes(16).toString("hex")}`;
