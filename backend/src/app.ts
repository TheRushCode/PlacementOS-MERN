import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { applicationRouter } from "./routes/application.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { candidateRouter } from "./routes/candidate.routes.js";
import { collegeRouter } from "./routes/college.routes.js";
import { companyRouter } from "./routes/company.routes.js";
import { driveRouter } from "./routes/drive.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { interviewRouter } from "./routes/interview.routes.js";
import { jobRouter } from "./routes/job.routes.js";
import { notificationRouter } from "./routes/notification.routes.js";
import { offerRouter } from "./routes/offer.routes.js";
import { qualificationRouter } from "./routes/qualification.routes.js";
import { reportRouter } from "./routes/report.routes.js";
import { skillRouter } from "./routes/skill.routes.js";

function sanitizeObject(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeObject);
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith("$") || k === "__proto__" || k === "constructor") {
        continue;
      }
      clean[k] = sanitizeObject(v);
    }
    return clean;
  }
  return value;
}

export function createApp(
  configureExtraRoutes?: (app: express.Express) => void
): express.Express {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    })
  );
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: env.NODE_ENV === "test" ? 10_000 : 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = sanitizeObject(req.body);
    }
    next();
  });

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/colleges", collegeRouter);
  app.use("/api/v1/qualifications", qualificationRouter);
  app.use("/api/v1/skills", skillRouter);
  app.use("/api/v1/candidates", candidateRouter);
  app.use("/api/v1/companies", companyRouter);
  app.use("/api/v1/jobs", jobRouter);
  app.use("/api/v1/drives", driveRouter);
  app.use("/api/v1/applications", applicationRouter);
  app.use("/api/v1/interviews", interviewRouter);
  app.use("/api/v1/offers", offerRouter);
  app.use("/api/v1/notifications", notificationRouter);
  app.use("/api/v1/reports", reportRouter);
  if (configureExtraRoutes) {
    configureExtraRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
