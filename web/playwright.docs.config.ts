import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e-docs",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4319",
    browserName: "chromium",
    launchOptions: {
      executablePath: process.env.TRESTLE_BROWSER_EXECUTABLE || undefined,
    },
  },
  webServer: {
    command:
      "npm run preview --prefix ../docs-site -- --host 127.0.0.1 --port 4319 --strictPort",
    url: "http://127.0.0.1:4319",
    reuseExistingServer: false,
  },
});
