import { eventLimits } from "@crashlens/shared/limits";
import { stripUrl, truncate } from "./text.ts";

export const readContext = () => ({
  url: truncate(stripUrl(location.href), eventLimits.url),
  userAgent: truncate(navigator.userAgent, eventLimits.userAgent),
  language: truncate(navigator.language, eventLimits.language),
  viewport: { width: Math.round(window.innerWidth), height: Math.round(window.innerHeight) },
});
