import type { Page } from "@playwright/test";

export async function stubDemoVideo(page: Page) {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="en"><title>Demonstration</title><p>Demonstration</p></html>',
    }),
  );
}
