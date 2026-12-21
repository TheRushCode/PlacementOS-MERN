import { Router } from "express";
import { HealthResponseSchema } from "@placementos/shared";
import { env } from "../config/env.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const payload = HealthResponseSchema.parse({
    status: "ok",
    service: "placementos-mern-api",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    aiEnabled: env.ENABLE_AI_FEATURES,
  });

  res.status(200).json(payload);
});
