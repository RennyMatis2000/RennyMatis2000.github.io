import { defineConfig, devices } from "@playwright/test";

const port = 4173;
const webkitSpecs = ["axe", "single-page", "projects-stage", "cover"];

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      grep: [/@phone\b/, new RegExp(`(?:^|\\s)(?:${webkitSpecs.join("|")})\\.spec\\.ts\\s`)],
    },
  ],
  webServer: {
    command: "node scripts/serve.ts",
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(port) },
  },
});
