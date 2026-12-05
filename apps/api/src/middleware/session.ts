import session from "express-session";
import { RedisStore } from "connect-redis";
import { redis } from "../lib/redis.ts";

declare module "express-session" {
  interface SessionData {
    userId: string;
  }
}

export const SESSION_COOKIE = "crashlens.sid";

const secret = process.env.SESSION_SECRET;
if (!secret) throw new Error("SESSION_SECRET is not set");

const isProduction = process.env.NODE_ENV === "production";

export default session({
  store: new RedisStore({ client: redis, prefix: "sess:" }),
  name: SESSION_COOKIE,
  secret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 7,
  },
});