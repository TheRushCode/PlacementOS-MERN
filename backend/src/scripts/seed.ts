import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { seedDemoData } from "./seedData.js";

async function main(): Promise<void> {
  if (env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "true") {
    console.error(
      "Refusing to run demo seed in production without ALLOW_PROD_SEED=true."
    );
    process.exit(1);
  }

  await connectDatabase();
  const credentials = await seedDemoData();

  console.log("\nPlacementOS-MERN Demo Seed Complete:");
  console.table(credentials);

  await disconnectDatabase();
}

void main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
