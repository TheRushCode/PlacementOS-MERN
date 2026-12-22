import mongoose from "mongoose";
import { env } from "./env.js";

let isConnected = false;

mongoose.set("sanitizeFilter", true);

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<void> {
  if (isConnected || mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }

  await mongoose.connect(uri, {
    maxPoolSize: 15,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 20000,
  });
  isConnected = true;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  isConnected = false;
}

export function registerDatabaseShutdown(): void {
  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}. Closing MongoDB connection...`);
    await disconnectDatabase();
    process.exit(0);
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}
