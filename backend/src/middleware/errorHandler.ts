import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, message: string, code = "APP_ERROR") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: "NOT_FOUND",
    message: "The requested resource was not found.",
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Request validation failed.",
      details: err.flatten().fieldErrors,
    });
    return;
  }

  const requestId =
    (typeof req.headers["x-request-id"] === "string" &&
      req.headers["x-request-id"].slice(0, 64)) ||
    crypto.randomUUID();

  if (env.NODE_ENV !== "test") {
    const safeMsg = err instanceof Error ? err.message : "Unknown error";
    console.error(`[${requestId}] ${req.method} ${req.originalUrl}: ${safeMsg}`);
  }

  const message =
    env.NODE_ENV === "production"
      ? "Internal server error."
      : err instanceof Error
        ? err.message
        : "An unexpected internal error occurred.";

  res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message,
    requestId,
  });
}
