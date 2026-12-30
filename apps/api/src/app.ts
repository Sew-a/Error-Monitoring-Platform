import express from "express";
import health from "./routes/health.ts";
import auth from "./routes/auth.ts";
import orgs from "./routes/orgs.ts";
import logger from "./middleware/logger.ts";
import session from "./middleware/session.ts";
import notFound from "./middleware/notFound.ts";
import errorHandler from "./middleware/errorHandler.ts";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(logger);
app.use(session);

app.use("/api/health", health);
app.use("/api/auth", auth);
app.use("/api/orgs", orgs);
app.use(notFound);
app.use(errorHandler);

export default app;
