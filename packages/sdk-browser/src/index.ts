import { createClient } from "./client.ts";
import type { Options } from "./client.ts";

export type { Options };

let client: ReturnType<typeof createClient> | undefined;

export const init = (options: Options) => {
  if (typeof window === "undefined" || client) return;
  client = createClient(options);
};

export const captureException = (error: unknown) => client?.captureException(error);

export const flush = () => client?.flush() ?? Promise.resolve();

export const close = () => {
  client?.close();
  client = undefined;
};
