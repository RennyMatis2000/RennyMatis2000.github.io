import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, expect } from "@playwright/test";

const url = new URL("../dist/Renny-Matis-Portfolio.html", import.meta.url).href;
const pdf = readFileSync(new URL("../public/Renny_Matis_Resume.pdf", import.meta.url));
const browser = await chromium.launch();
const errors = [];
const videoHost = "https://www.youtube-nocookie.com/";
const leftVideo = (request) =>
  request.url().startsWith(videoHost) && request.failure()?.errorText === "net::ERR_ABORTED";
async function open(width, height, mobile = false) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
  });
  page.setDefaultTimeout(8000);
  await page.route(`${videoHost}**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Demonstration</title>" }),
  );
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  page.on("requestfailed", (r) => {
    if (!leftVideo(r)) errors.push(`${r.url().slice(0, 100)} ${r.failure()?.errorText}`);
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("h1")).toBeVisible();
  return page;
}
async function images(page) {
  const broken = await page.evaluate(async () => {
    const all = Array.from(document.images);
    await Promise.all(
      all.map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => {});
      }),
    );
    return all.filter((img) => !img.naturalWidth).map((img) => img.alt);
  });
  assert.deepEqual(broken, []);
}
try {
  const page = await open(1440, 900);
  await images(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("header a[href^='blob:']").click(),
  ]);
  assert.equal(download.suggestedFilename(), "Renny_Matis_Resume.pdf");
  assert.ok(readFileSync(await download.path()).equals(pdf));
  await page.locator("[data-explore]").click();
  await expect(page.locator("#projects")).toBeInViewport();
  const cards = page.locator("[data-slide] a");
  const count = await cards.count();
  assert.ok(count > 1);
  const status = page.locator("[data-project-row] [aria-live]");
  await expect(status).toContainText("project 1 of " + count);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(status).toContainText("project 2 of " + count);
  for (let i = 0; i < count; i++) {
    const index = (i + 1) % count;
    const href = await cards.nth(index).getAttribute("href");
    assert.ok(href.startsWith("#case/"));
    if (i === 0) await cards.nth(index).click();
    else await page.evaluate((hash) => (location.hash = hash), href);
    await expect(page.locator("#project-detail-title")).toBeVisible();
    assert.equal(new URL(page.url()).hash, href);
    await images(page);
    if (i < count - 1) {
      await page.goBack();
      await expect(cards).toHaveCount(count);
      if (i === 0) await expect(status).toContainText("project 2 of " + count);
    }
  }
  await page.locator('header a[href="#skills"]').click();
  const matches = page.locator('#skills a[href^="#case/"]');
  await expect(matches).toHaveCount(count);
  const web = page.locator("#skills button").filter({ hasText: "Web development" });
  await web.click();
  await expect(web).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => matches.count()).toBeLessThan(count);
  await page.locator("#skills button").filter({ hasText: "Show all" }).click();
  await expect(matches).toHaveCount(count);
  await page.getByRole("button", { name: "Dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("link", { name: "View demonstration video for Breakout Bubble", exact: true }).click();
  await expect(page.locator("#demonstration iframe")).toBeInViewport({ ratio: 1 });
  const phone = await open(390, 844, true);
  const rail = phone.locator("[data-project-row] ul");
  await rail.scrollIntoViewIfNeeded();
  const box = await rail.boundingBox();
  const y = Math.min(760, Math.round(box.y + box.height * 0.45));
  const cdp = await phone.context().newCDPSession(phone);
  const swipe = async (start, delta) => {
    for (let i = 0; i <= 22; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: start + (delta * i) / 22, y, id: 0 }],
      });
      await phone.waitForTimeout(13);
    }
    await phone.waitForTimeout(105);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const mobileStatus = phone.locator("[data-project-row] [aria-live]");
  await expect(mobileStatus).toContainText("project 1 of " + count);
  await swipe(303, -218);
  await expect(mobileStatus).toContainText("project 2 of " + count);
  await swipe(92, 196);
  await expect(mobileStatus).toContainText("project 1 of " + count);
  await phone.getByRole("button", { name: "Menu" }).click();
  await phone.locator('header a[href="#contact"]').click();
  await expect(phone.locator("#contact")).toBeInViewport();
  await expect(phone.locator("footer a[href^='mailto:']")).toHaveCount(1);
  assert.deepEqual(errors, []);
  process.stdout.write(
    `Offline Chromium checks passed for ${count} projects, images, resume, Skills, theme, swiping and contact.\n`,
  );
} finally {
  await browser.close();
}
