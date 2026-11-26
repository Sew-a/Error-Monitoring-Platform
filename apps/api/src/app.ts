// Builds the Express app without starting it, so tests (Supertest) can import it directly.
import express from "express";
import health from "./routes/health.ts";
import logger from "./middleware/logger.ts";
import notFound from "./middleware/notFound.ts";
import errorHandler from "./middleware/errorHandler.ts";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(logger);

app.use("/api/health", health);

app.use(notFound);
app.use(errorHandler);

export default app;
