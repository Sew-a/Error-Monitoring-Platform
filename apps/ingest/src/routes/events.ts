import express, { Router } from "express";
import { acceptEvents } from "../controllers/eventController.ts";
import { requireKey } from "../middleware/requireKey.ts";

const router = Router();

const body = express.text({ type: ["text/plain", "application/json"], limit: "256kb" });

router.post("/", requireKey, body, acceptEvents);

export default router;
