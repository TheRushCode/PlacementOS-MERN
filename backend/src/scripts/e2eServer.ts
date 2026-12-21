import fs from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { seedDemoData } from "./seedData.js";

const LOCAL_WINDOWS_MONGOD =
  "C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe";

async function startE2eServer(): Promise<void> {
  const systemBinary =
    process.env.MONGOMS_SYSTEM_BINARY ||
    (fs.existsSync(LOCAL_WINDOWS_MONGOD) ? LOCAL_WINDOWS_MONGOD : undefined);

  const mongoServer = await MongoMemoryServer.create(
    systemBinary ? { binary: { systemBinary } } : undefined
  );

  await connectDatabase(mongoServer.getUri());
  await seedDemoData();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`E2E API server listening on port ${env.PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDatabase();
    await mongoServer.stop();
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}

void startE2eServer().catch((err) => {
  console.error("Failed to start E2E server:", err);
  process.exit(1);
});
