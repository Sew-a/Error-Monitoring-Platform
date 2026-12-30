import { eventLimits } from "@crashlens/shared/limits";
import { describe, truncate } from "./text.ts";

export type ErrorInfo = { type: string; message: string; stack?: string };

export const toErrorInfo = (value: unknown): ErrorInfo => {
  const error = value as { name?: unknown; message?: unknown; stack?: unknown } | null | undefined;
  const looksLikeError = typeof error === "object" && error !== null && typeof error.message === "string";

  if (!looksLikeError) {
    return { type: "Error", message: truncate(describe(value), eventLimits.errorMessage) };
  }

  return {
    type: truncate(typeof error.name === "string" && error.name ? error.name : "Error", eventLimits.errorType),
    message: truncate(error.message as string, eventLimits.errorMessage),
    stack: typeof error.stack === "string" ? truncate(error.stack, eventLimits.errorStack) : undefined,
  };
};
