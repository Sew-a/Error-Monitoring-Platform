import { z } from "zod";
import { eventLimits } from "../limits.ts";

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replaceAll("\0", "").replace(/\p{Surrogate}/gu, "\uFFFD"));

export const breadcrumbSchema = z.object({
  type: z.enum(["click", "fetch", "xhr", "console"]),
  timestamp: z.iso.datetime(),
  message: text(eventLimits.breadcrumbMessage),
});

const eventTime = z.iso.datetime().refine((value) => value >= "2000", "Timestamp is too old");

export const eventSchema = z.object({
  timestamp: eventTime,
  release: text(eventLimits.release).optional(),
  mechanism: z.enum(["onerror", "unhandledrejection", "manual"]),
  error: z.object({
    type: text(eventLimits.errorType),
    message: text(eventLimits.errorMessage),
    stack: text(eventLimits.errorStack).optional(),
  }),
  breadcrumbs: z.array(breadcrumbSchema).max(eventLimits.breadcrumbs),
  context: z.object({
    url: text(eventLimits.url),
    userAgent: text(eventLimits.userAgent),
    language: text(eventLimits.language),
    viewport: z.object({
      width: z.number().int().nonnegative(),
      height: z.number().int().nonnegative(),
    }),
  }),
});

export const eventBatchSchema = z.object({
  events: z.array(eventSchema).min(1).max(eventLimits.batch),
});

export const queuedEventSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  event: eventSchema,
});

export type Breadcrumb = z.infer<typeof breadcrumbSchema>;
export type CrashEvent = z.infer<typeof eventSchema>;
export type EventBatch = z.infer<typeof eventBatchSchema>;
export type QueuedEvent = z.infer<typeof queuedEventSchema>;
