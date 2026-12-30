export type Role = "owner" | "admin" | "member";
export type Platform = "javascript" | "react";
export type User = { id: string; email: string; name: string | null };
export type Org = { id: string; name: string; role: Role };
export type Project = {
  id: string;
  name: string;
  platform: Platform;
  publicKey: string;
  createdAt: string;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const unreachable = "Couldn't reach the server. Check that the API is running, then try again.";

let handleSignedOut = () => {};

export const onSignedOut = (handler: () => void) => {
  handleSignedOut = handler;
};

export const request = async <T>(path: string, body?: unknown, method?: "POST") => {
  const res = await fetch(`/api${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, unreachable);
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401) handleSignedOut();
    throw new ApiError(res.status, data?.msg ?? unreachable);
  }

  return data as T;
};

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : unreachable;
