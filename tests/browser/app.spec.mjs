import { test, expect } from "@playwright/test";

test.beforeEach(async ({ request }) => { await request.post("/api/test/reset"); });

async function noOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBeTruthy();
}
async function sidebar(page, project) {
  if (project.name !== "desktop") await page.getByRole("button", { name: "Open navigation" }).click();
  return project.name === "desktop" ? page.getByRole("complementary", { name: "Main navigation" }) : page.getByRole("dialog", { name: "Main navigation" });
}
async function savedChat(page, request) {
  const id = new URL(page.url()).pathname.split("/").at(-1);
  return (await (await request.get("/api/chats/" + id)).json()).chat;
}

test("welcome, appearance, responsive navigation and profile save/clear", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("after Class 10.");
  await noOverflow(page);
  await expect(page.getByText("A fresh start", { exact: true })).toBeAttached();
  await page.screenshot({ path: info.outputPath("welcome-light.png"), fullPage: true });
  await page.getByRole("button", { name: "Toggle light and dark appearance" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: info.outputPath("welcome-dark.png"), fullPage: true });
  await page.getByRole("button", { name: "Toggle light and dark appearance" }).click();
  await page.getByRole("button", { name: /Compare my options/ }).click();
  await expect(page.getByRole("textbox", { name: "Your message", exact: true })).toHaveValue(/compare Science/);
  await expect(page.getByRole("textbox", { name: "Your message", exact: true })).toBeFocused();

  const navigation = await sidebar(page, info.project);
  await navigation.getByRole("link", { name: "Student profile", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A little about you." })).toBeVisible();
  await page.getByLabel("Education board", { exact: true }).fill("CBSE");
  await page.getByLabel("Subjects you enjoy", { exact: true }).fill("History, mathematics");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("up to date");
  await page.reload();
  await expect(page.getByLabel("Education board", { exact: true })).toHaveValue("CBSE");
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("profile-light.png"), fullPage: true });
  await page.getByRole("button", { name: "Clear education details", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear details", exact: true }).click();
  await expect(page.getByLabel("Education board", { exact: true })).toHaveValue("");
});

test("new chats stream once, allow drafting, survive reload and retry without duplication", async ({ page, request }, info) => {
  const bodies = [];
  page.on("request", (entry) => { if (entry.url().endsWith("/api/chat")) bodies.push(entry.postDataJSON()); });
  await page.goto("/");
  await page.getByRole("textbox", { name: "Your message", exact: true }).fill("I am confused about what to choose after Class 10.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Your message", exact: true }).fill("I also enjoy history.");
  await expect(page.getByRole("button", { name: "Retry reply", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your message", exact: true })).toHaveValue("I also enjoy history.");
  expect((await savedChat(page, request)).messages).toHaveLength(2);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry reply", exact: true })).toBeVisible();
  expect((await savedChat(page, request)).messages).toHaveLength(4);
  await page.reload();
  await expect(page.getByRole("article", { name: "Your message", exact: true })).toHaveCount(2);
  await expect(page.getByRole("article", { name: "Counselor reply", exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "Retry reply", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry reply", exact: true })).toBeVisible();
  expect((await savedChat(page, request)).messages).toHaveLength(4);
  expect(bodies).toHaveLength(3);
  expect(bodies[0]).toHaveProperty("turn");
  expect(bodies[0]).not.toHaveProperty("messages");
  expect(bodies[0]).not.toHaveProperty("model");
  expect(bodies[2].retry).toBe(true);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("conversation-light.png"), fullPage: true });
});

test("stop preserves an interrupted reply and retry completes the same turn", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Your message", exact: true }).fill("Help me compare my education options.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Counselor reply", exact: true })).toContainText("Start with");
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByText("Stopped. You can retry or ask a follow-up.", { exact: true })).toBeVisible();
  await expect.poll(async () => (await savedChat(page, request)).messages.at(-1).status).toBe("interrupted");
  const original = await savedChat(page, request);
  await page.getByRole("button", { name: "Retry reply", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry reply", exact: true })).toBeVisible();
  const retried = await savedChat(page, request);
  expect(retried.messages).toHaveLength(2);
  expect(retried.messages.at(-1).id).toBe(original.messages.at(-1).id);
  expect(retried.messages.at(-1).status).toBe("complete");
});

test("provider errors have a working retry", async ({ page, request }) => {
  await request.post("/api/test/reset?failNext=1");
  await page.goto("/");
  await page.getByRole("textbox", { name: "Your message", exact: true }).fill("Help me find a direction after Class 10.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Please retry");
  await page.getByRole("button", { name: "Retry message", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry reply", exact: true })).toBeVisible();
  expect((await savedChat(page, request)).messages).toHaveLength(2);
});

test("history loads in pages, searches message content, loads older messages and deletes", async ({ page, request }, info) => {
  await request.post("/api/test/seed");
  await page.goto("/");
  let navigation = await sidebar(page, info.project);
  await expect(navigation.getByRole("link", { name: /Conversation \d+/ })).toHaveCount(30);
  await navigation.getByRole("button", { name: "Load more conversations", exact: true }).click();
  await expect(navigation.getByRole("link", { name: /Conversation \d+/ })).toHaveCount(35);
  await navigation.getByRole("link", { name: "Conversation 34", exact: true }).click();
  await expect(page.getByRole("button", { name: "Load earlier messages", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Load earlier messages", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(100);
  await page.getByRole("button", { name: "Load earlier messages", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(101);
  if (info.project.name !== "desktop") navigation = await sidebar(page, info.project);
  await navigation.getByRole("textbox", { name: "Search conversations", exact: true }).fill("C++");
  await expect(navigation.getByRole("link", { name: "Conversation 0", exact: true })).toBeVisible();
  await expect(navigation.getByRole("link", { name: /Conversation \d+/ })).toHaveCount(1);
  await navigation.getByRole("button", { name: "Delete Conversation 0", exact: true }).click();
  const confirmation = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Delete this conversation?" }) });
  await confirmation.getByRole("button", { name: "Delete conversation", exact: true }).click();
  await expect(navigation.getByText("No conversations found", { exact: true })).toBeVisible();
});


test("keyboard navigation restores focus and layout reflows at a 200-percent equivalent viewport", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "One desktop viewport reflow check is sufficient.");
  await page.setViewportSize({ width: 720, height: 500 });
  await page.goto("/");
  await noOverflow(page);
  const menu = page.getByRole("button", { name: "Open navigation", includeHidden: true });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Main navigation" })).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: /Find my direction/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Your message", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "Send message", exact: true })).toBeInViewport();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.getByRole("button", { name: "Send message", exact: true }).evaluate((element) => parseFloat(getComputedStyle(element).transitionDuration))).toBeLessThan(0.001);
});

test("failed profile saves and clears preserve details and offer a visible recovery", async ({ page }) => {
  await page.goto("/profile");
  await page.getByLabel("Subjects you enjoy", { exact: true }).fill("History");
  await page.route("**/api/profile", async (route) => {
    if (route.request().method() === "PUT") return route.fulfill({ status: 500, json: { error: "Could not save your profile. Please try again." } });
    return route.continue();
  });
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Could not save");
  await expect(page.getByLabel("Subjects you enjoy", { exact: true })).toHaveValue("History");
  await page.unroute("**/api/profile");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("up to date");
  await page.route("**/api/profile", async (route) => {
    if (route.request().method() === "DELETE") return route.fulfill({ status: 500, json: { error: "Could not clear your education details." } });
    return route.continue();
  });
  await page.getByRole("button", { name: "Clear education details", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Clear details", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Could not clear");
  await page.unroute("**/api/profile");
  await dialog.getByRole("button", { name: "Clear details", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByLabel("Subjects you enjoy", { exact: true })).toHaveValue("");
});
