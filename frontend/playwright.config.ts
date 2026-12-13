import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.pw.ts",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 1440, height: 815 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
