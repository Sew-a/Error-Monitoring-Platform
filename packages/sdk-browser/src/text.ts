export const truncate = (value: string, max: number) => (value.length > max ? value.slice(0, max) : value);

export const describe = (value: unknown) => {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
};

export const stripUrl = (url: string) => {
  const [address = "", ...rest] = url.split("#");
  const path = (address.split("?")[0] ?? "").replace(/\/\/[^/@]*@/, "//");
  const hash = rest.join("#");
  return hash && !hash.includes("=") ? `${path}#${hash.split("?")[0]}` : path;
};
