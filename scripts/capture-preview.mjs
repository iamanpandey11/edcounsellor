import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe") ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);
const browser = await chromium.launch({ executablePath });
await mkdir("artifacts/previews", { recursive: true });
try {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:3101", viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await context.request.post("/api/test/reset");
  await page.goto("/");
  await page.getByText("A fresh start", { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "artifacts/previews/desktop-light.png" });
  await page.getByRole("button", { name: "Toggle light and dark appearance" }).click();
  await page.screenshot({ path: "artifacts/previews/desktop-dark.png" });
  await page.getByRole("button", { name: "Toggle light and dark appearance" }).click();
  await context.request.put("/api/profile", { data: { stage: "Studying in Class 10", board: "CBSE", region: "Maharashtra", subjects: "History, mathematics", interests: "Reading about people, drawing, and solving problems", goals: "Compare subjects and understand what I want to explore next." } });
  await page.goto("/profile");
  await page.getByLabel("Education board", { exact: true }).waitFor();
  await page.screenshot({ path: "artifacts/previews/profile.png" });
  await page.goto("/");
  await page.getByRole("textbox", { name: "Your message", exact: true }).fill("I enjoy history and mathematics. How can I explore my options after Class 10?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await page.getByRole("button", { name: "Retry reply", exact: true }).waitFor();
  await page.screenshot({ path: "artifacts/previews/conversation.png" });
  const mobile = await browser.newContext({ baseURL: "http://127.0.0.1:3101", viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto("/");
  await mobilePage.getByRole("heading", { level: 1 }).waitFor();
  await mobilePage.evaluate(() => document.fonts.ready);
  await mobilePage.screenshot({ path: "artifacts/previews/mobile.png" });
  await mobilePage.getByRole("button", { name: "Open navigation" }).click();
  await mobilePage.getByRole("dialog", { name: "Main navigation" }).waitFor();
  await mobilePage.screenshot({ path: "artifacts/previews/mobile-navigation.png" });
  console.info("UI previews saved in artifacts/previews (synthetic student data).");
} finally { await browser.close(); }
