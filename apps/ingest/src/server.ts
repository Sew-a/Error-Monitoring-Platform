import app from "./app.ts";
import { redis } from "./lib/redis.ts";

const PORT = process.env.INGEST_PORT || 8001;

await redis.connect();

app.listen(PORT, () => {
  console.log(`Ingest is running on port ${PORT}`);
});
