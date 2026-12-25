import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const installedChrome = process.platform === "win32" && existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe") ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined;
export default defineConfig({
  testDir: "./tests/browser", timeout: 60_000, expect: { timeout: 15_000 }, workers: 1, fullyParallel: false,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://127.0.0.1:3101", launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || installedChrome }, screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    { name: "mobile", use: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: "node node_modules/next/dist/bin/next dev tests/browser-fixture --turbopack --hostname 127.0.0.1 --port 3101", url: "http://127.0.0.1:3101", reuseExistingServer: process.env.EDC_REUSE_UI_SERVER === "1", timeout: 120_000, env: { NEXT_TELEMETRY_DISABLED: "1" } },
});
