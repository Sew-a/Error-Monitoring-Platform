import app from "./app.ts";
import { redis } from "./lib/redis.ts";

const PORT = process.env.PORT || 8000;

await redis.connect();

app.listen(PORT, () => {
  console.log(`API is running on port ${PORT}`);
});