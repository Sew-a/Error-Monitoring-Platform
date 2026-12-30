export const eventQueue = {
  stream: "events:incoming",
  deadStream: "events:dead",
  group: "workers",
  field: "data",
  maxLength: 100000,
} as const;
