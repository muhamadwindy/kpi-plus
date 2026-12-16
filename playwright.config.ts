import { defineConfig, devices } from "@playwright/test";

// Tes hanya membaca data, jadi aman dijalankan ke situs live maupun lokal.
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://kpi-plus.vercel.app",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
  ],
});
