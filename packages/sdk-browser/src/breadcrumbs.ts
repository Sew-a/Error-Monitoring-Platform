import type { Breadcrumb } from "@crashlens/shared";
import { eventLimits } from "@crashlens/shared/limits";
import { describe, stripUrl, truncate } from "./text.ts";

type Add = (type: Breadcrumb["type"], message: string) => void;

export const createBreadcrumbs = () => {
  const list: Breadcrumb[] = [];

  const add: Add = (type, message) => {
    list.push({
      type,
      timestamp: new Date().toISOString(),
      message: truncate(message, eventLimits.breadcrumbMessage),
    });
    if (list.length > eventLimits.breadcrumbs) list.shift();
  };

  return { add, snapshot: () => [...list] };
};

const describeElement = (element: Element) => {
  const tag = element.tagName.toLowerCase();
  const id = element.id ? `#${element.id}` : "";
  const classes = [...element.classList].slice(0, 3).map((name) => `.${name}`).join("");
  const showsLabel = element.matches("button, a, [role=button]");
  const label = showsLabel ? (element.textContent ?? "").trim().replace(/\s+/g, " ") : "";

  return `${tag}${id}${classes}${label ? ` "${truncate(label, 50)}"` : ""}`;
};

const watchClicks = (add: Add) => {
  const onClick = (event: Event) => {
    if (!(event.target instanceof Element)) return;
    const element = event.target.closest("button, a, [role=button], input, select, textarea, label") ?? event.target;
    add("click", describeElement(element));
  };

  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
};

const watchConsole = (add: Add) => {
  const levels = ["log", "info", "warn", "error"] as const;
  const originals = levels.map((level) => [level, console[level]] as const);

  for (const [level, original] of originals) {
    console[level] = (...args: unknown[]) => {
      try {
        add("console", `${level}: ${args.map(describe).join(" ")}`);
      } catch {}
      original.apply(console, args);
    };
  }

  return () => {
    for (const [level, original] of originals) console[level] = original;
  };
};

const watchFetch = (add: Add, ignored: (url: string) => boolean) => {
  const original = window.fetch;

  const wrapped: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (ignored(url)) return original.call(window, input, init);

    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const target = `${method} ${stripUrl(url)}`;
    const started = Date.now();

    try {
      const response = await original.call(window, input, init);
      add("fetch", `${target} ${response.status} ${Date.now() - started}ms`);
      return response;
    } catch (error) {
      add("fetch", `${target} failed ${Date.now() - started}ms`);
      throw error;
    }
  };

  window.fetch = wrapped;

  return () => {
    if (window.fetch === wrapped) window.fetch = original;
  };
};

const watchXhr = (add: Add, ignored: (url: string) => boolean) => {
  const prototype = XMLHttpRequest.prototype;
  const originalOpen = prototype.open;
  const originalSend = prototype.send;
  const requests = new WeakMap<XMLHttpRequest, { method: string; url: string }>();

  prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    requests.set(this, { method: method.toUpperCase(), url: String(url) });
    return (originalOpen as (...args: unknown[]) => void).call(this, method, url, ...rest);
  } as typeof prototype.open;

  prototype.send = function (this: XMLHttpRequest, body) {
    const request = requests.get(this);

    if (request && !ignored(request.url)) {
      const started = Date.now();
      this.addEventListener(
        "loadend",
        () => add("xhr", `${request.method} ${stripUrl(request.url)} ${this.status || "failed"} ${Date.now() - started}ms`),
        { once: true },
      );
    }

    return originalSend.call(this, body);
  };

  return () => {
    prototype.open = originalOpen;
    prototype.send = originalSend;
  };
};

export const watchBrowser = (add: Add, ignored: (url: string) => boolean) => {
  const restores = [watchClicks(add), watchConsole(add), watchFetch(add, ignored), watchXhr(add, ignored)];
  return () => restores.forEach((restore) => restore());
};
