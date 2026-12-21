import { createApp } from "./app.js";
import { connectDatabase, registerDatabaseShutdown } from "./config/db.js";
import { env } from "./config/env.js";

async function bootstrap(): Promise<void> {
  await connectDatabase();
  registerDatabaseShutdown();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(
      `PlacementOS-MERN API listening on port ${env.PORT} (${env.NODE_ENV})`
    );
  });
}

void bootstrap().catch((err) => {
  console.error("Failed to start PlacementOS-MERN API:", err);
  process.exit(1);
});
