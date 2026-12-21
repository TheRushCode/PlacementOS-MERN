import path from "node:path";
import { defineConfig } from "@playwright/test";

const ROOT_DIR = process.cwd();

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: "http://localhost:5175",
    channel: process.env.CI ? undefined : "msedge",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "npm run e2e:server --workspace=backend",
      cwd: ROOT_DIR,
      url: "http://localhost:5055/api/v1/health",
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: "test",
        PORT: "5055",
        CORS_ORIGIN: "http://localhost:5175",
      },
    },
    {
      command: "npm run dev --workspace=frontend",
      cwd: ROOT_DIR,
      url: "http://localhost:5175",
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: "5175",
        VITE_PROXY_TARGET: "http://localhost:5055",
      },
    },
  ],
});
