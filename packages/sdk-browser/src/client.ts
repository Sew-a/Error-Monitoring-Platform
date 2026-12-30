import type { CrashEvent } from "@crashlens/shared";
import { eventLimits } from "@crashlens/shared/limits";
import { createBreadcrumbs, watchBrowser } from "./breadcrumbs.ts";
import { readContext } from "./context.ts";
import { toErrorInfo } from "./errors.ts";
import type { ErrorInfo } from "./errors.ts";
import { truncate } from "./text.ts";
import { createTransport } from "./transport.ts";

export type Options = { key: string; release?: string; endpoint?: string };

const repeatWindowMs = 1000;

export const createClient = ({ key, release, endpoint = "http://localhost:8001" }: Options) => {
  const base = endpoint.replace(/\/+$/, "");
  const url = `${base}/v1/events?key=${encodeURIComponent(key)}`;
  const nativeFetch = window.fetch;

  const transport = createTransport({
    send: (body) =>
      nativeFetch.call(window, url, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body,
        credentials: "omit",
      }),
    beacon: (body) => navigator.sendBeacon?.(url, body) ?? false,
  });

  const breadcrumbs = createBreadcrumbs();
  const recent = new Map<string, number>();

  const isRepeat = (error: ErrorInfo) => {
    const now = Date.now();
    for (const [signature, seen] of recent) {
      if (now - seen > repeatWindowMs) recent.delete(signature);
    }

    const signature = `${error.type}|${error.message}|${error.stack}`;
    if (recent.has(signature)) return true;
    recent.set(signature, now);
    return false;
  };

  const capture = (error: ErrorInfo, mechanism: CrashEvent["mechanism"]) => {
    try {
      if (isRepeat(error)) return;

      transport.add({
        timestamp: new Date().toISOString(),
        release: release === undefined ? undefined : truncate(release, eventLimits.release),
        mechanism,
        error,
        breadcrumbs: breadcrumbs.snapshot(),
        context: readContext(),
      });
    } catch {}
  };

  const onError = (event: ErrorEvent) => {
    if (event.error !== undefined && event.error !== null) return capture(toErrorInfo(event.error), "onerror");

    const stack = event.filename ? `    at ${event.filename}:${event.lineno}:${event.colno}` : undefined;
    capture({ ...toErrorInfo(event.message), stack }, "onerror");
  };

  const onRejection = (event: PromiseRejectionEvent) => capture(toErrorInfo(event.reason), "unhandledrejection");

  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") transport.flushOnUnload();
  };

  const unwatch = watchBrowser(breadcrumbs.add, (target) => target.startsWith(`${base}/`));

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  window.addEventListener("pagehide", transport.flushOnUnload);
  document.addEventListener("visibilitychange", onVisibilityChange);

  const close = () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    window.removeEventListener("pagehide", transport.flushOnUnload);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    unwatch();
    transport.flushOnUnload();
  };

  return {
    captureException: (error: unknown) => capture(toErrorInfo(error), "manual"),
    flush: transport.flush,
    close,
  };
};
