import { readFile, stat } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { notFoundCopy, pageDescriptions, profile, siteOrigin } from "../content";

const exportPages = [
  { file: "index.html", title: `Projects | ${profile.name}`, description: pageDescriptions.projects },
  { file: "about/index.html", title: `About | ${profile.name}`, description: pageDescriptions.about },
  { file: "contact/index.html", title: `Contact | ${profile.name}`, description: pageDescriptions.contact },
  { file: "404.html", title: `${notFoundCopy.heading} | ${profile.name}`, description: pageDescriptions.notFound },
];

for (const { file, title, description } of exportPages) {
  test(`${file} ships a link preview and favicon`, async ({ page }) => {
    const html = await readFile(`out/${file}`, "utf8");
    const metadata = await page.evaluate((source) => {
      const { head } = new DOMParser().parseFromString(source, "text/html");
      return {
        title: head.querySelector("title")?.textContent,
        description: head.querySelector('meta[name="description"]')?.getAttribute("content"),
        url: head.querySelector('meta[property="og:url"]')?.getAttribute("content"),
        ogTitle: head.querySelector('meta[property="og:title"]')?.getAttribute("content"),
        ogDescription: head.querySelector('meta[property="og:description"]')?.getAttribute("content"),
        image: head.querySelector('meta[property="og:image"]')?.getAttribute("content"),
        icon: head.querySelector('link[rel="icon"]')?.getAttribute("href"),
      };
    }, html);

    expect(metadata).toEqual({
      title,
      description,
      url: new URL(file.replace(/index\.html$/, ""), siteOrigin).href,
      ogTitle: title,
      ogDescription: description,
      image: new URL("/og.png", siteOrigin).href,
      icon: "/favicon.svg",
    });

    const image = await readFile(`out${new URL(String(metadata.image)).pathname}`);
    expect(image.subarray(12, 16).toString("ascii")).toBe("IHDR");
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
    expect((await stat(`out${metadata.icon}`)).isFile()).toBe(true);
  });
}

for (const path of ["/no-such-page/", "/projects/no-such/"]) {
  test(`${path} serves the exported 404 and leads home`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    expect(await response?.text()).toBe(await readFile("out/404.html", "utf8"));

    await expect(page.getByRole("navigation")).toBeVisible();
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: notFoundCopy.heading, level: 1 })).toBeVisible();
    const homeLink = main.getByRole("link", { name: notFoundCopy.homeLink });
    await expect(homeLink).toHaveAttribute("href", "/");
    await homeLink.click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
  });
}
