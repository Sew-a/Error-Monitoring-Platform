// An Error with an HTTP status code. Create one, set .status, and pass it to next().
export type HttpError = Error & { status?: number };
