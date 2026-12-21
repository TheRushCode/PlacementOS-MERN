import fs from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";
import { connectDatabase, disconnectDatabase } from "../../src/config/db.js";

const LOCAL_WINDOWS_MONGOD =
  "C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe";

export async function startTestDatabase(): Promise<MongoMemoryServer> {
  const systemBinary =
    process.env.MONGOMS_SYSTEM_BINARY ||
    (fs.existsSync(LOCAL_WINDOWS_MONGOD) ? LOCAL_WINDOWS_MONGOD : undefined);

  const server = await MongoMemoryServer.create(
    systemBinary ? { binary: { systemBinary } } : undefined
  );
  await connectDatabase(server.getUri());
  return server;
}

export async function stopTestDatabase(
  server: MongoMemoryServer | undefined
): Promise<void> {
  await disconnectDatabase();
  if (server) {
    await server.stop();
  }
}
