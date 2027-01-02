import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5197";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  use: {
    baseURL,
    viewport: { width: 390, height: 667 },
    hasTouch: true,
    reducedMotion: "reduce",
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
  webServer: {
    command: "pnpm exec vp preview --host 127.0.0.1 --port 5197 --strictPort",
    url: baseURL,
  },
});
