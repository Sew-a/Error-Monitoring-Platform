import express from "express";
import events from "./routes/events.ts";
import cors from "./middleware/cors.ts";
import errorHandler from "./middleware/errorHandler.ts";
import { httpError } from "./middleware/httpError.ts";

const app = express();

app.disable("x-powered-by");
app.use(cors);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/v1/events", events);
app.use((_req, _res, next) => next(httpError(404, "Not found")));
app.use(errorHandler);

export default app;
