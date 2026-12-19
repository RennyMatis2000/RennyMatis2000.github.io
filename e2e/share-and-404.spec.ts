import { execFile } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { promisify } from "node:util";
import { expect, test, type Page } from "@playwright/test";
import { notFoundCopy, profile, projects, sections, siteOrigin } from "../content";

const execFileAsync = promisify(execFile);

const home = new URL("/", siteOrigin).href;
const [intro, ...linked] = sections;

async function readHead(page: Page, file: string) {
  const html = await readFile(`out/${file}`, "utf8");
  return page.evaluate((source) => {
    const parsed = new DOMParser().parseFromString(source, "text/html");
    const attribute = (selector: string, name: string): string | null =>
      parsed.querySelector(selector)?.getAttribute(name) ?? null;
    return {
      title: parsed.querySelector("title")?.textContent ?? null,
      description: attribute('meta[name="description"]', "content"),
      url: attribute('meta[property="og:url"]', "content"),
      ogTitle: attribute('meta[property="og:title"]', "content"),
      ogDescription: attribute('meta[property="og:description"]', "content"),
      image: attribute('meta[property="og:image"]', "content"),
      icon: attribute('link[rel="icon"]', "href"),
      robots: attribute('meta[name="robots"]', "content"),
      canonical: attribute('link[rel="canonical"]', "href"),
      refresh: attribute('meta[http-equiv="refresh"]', "content"),
      links: Array.from(parsed.querySelectorAll("main a"), (link) => link.getAttribute("href")),
    };
  }, html);
}

test("/ ships a title, a description, a link preview and a favicon whose files exist", async ({ page }) => {
  const head = await readHead(page, "index.html");
  expect(head).toMatchObject({
    title: profile.name,
    description: profile.claim,
    url: home,
    ogTitle: profile.name,
    ogDescription: profile.claim,
    image: new URL("/og.png", siteOrigin).href,
    icon: "/favicon.svg",
    robots: null,
    refresh: null,
  });

  const image = await readFile(`out${new URL(String(head.image)).pathname}`);
  expect(image.subarray(12, 16).toString("ascii")).toBe("IHDR");
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
  expect((await stat(`out${head.icon}`)).isFile()).toBe(true);
});

for (const project of projects) {
  test(`/projects/${project.slug}/ ships unique metadata and a 1200x630 Open Graph image`, async ({ page }) => {
    const head = await readHead(page, `projects/${project.slug}/index.html`);
    const expectedTitle = `${project.title} | ${profile.name}`;
    expect(head).toMatchObject({
      title: expectedTitle,
      description: project.problem,
      url: new URL(`/projects/${project.slug}/`, siteOrigin).href,
      ogTitle: expectedTitle,
      ogDescription: project.problem,
      image: new URL(`/og/${project.slug}.png`, siteOrigin).href,
      icon: "/favicon.svg",
      robots: null,
      refresh: null,
    });

    const image = await readFile(`out${new URL(String(head.image)).pathname}`);
    expect(image.subarray(12, 16).toString("ascii")).toBe("IHDR");
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
  });
}

test("scripts/capture-og.ts captures 1200x630 Intro and project previews without layout collapse", async ({
  baseURL,
}, testInfo) => {
  const output = testInfo.outputPath("og.png");
  await execFileAsync(process.execPath, ["scripts/capture-og.ts", baseURL ?? "http://127.0.0.1:4173", output]);
  const image = await readFile(output);
  expect(image.subarray(12, 16).toString("ascii")).toBe("IHDR");
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);

  const projectOutput = testInfo.outputPath("capstone-og.png");
  await execFileAsync(process.execPath, [
    "scripts/capture-og.ts",
    baseURL ?? "http://127.0.0.1:4173",
    projectOutput,
    "--slug=capstone",
  ]);
  const projectImage = await readFile(projectOutput);
  expect(projectImage.subarray(12, 16).toString("ascii")).toBe("IHDR");
  expect([projectImage.readUInt32BE(16), projectImage.readUInt32BE(20)]).toEqual([1200, 630]);
});

for (const { path, target } of [
  { path: "about", target: "background" },
  { path: "contact", target: "contact" },
] as const) {
  test(`/${path}/ is kept out of search results and sends the visitor to #${target}`, async ({ page }) => {
    const head = await readHead(page, `${path}/index.html`);
    expect(head.robots).toMatch(/\bnoindex\b/);
    expect(head.canonical).toBe(home);
    expect(head.refresh).toBe(`0; url=/#${target}`);
    expect(head.links).toEqual([`/#${target}`]);
    expect(head.description?.trim()).not.toBe("");
  });
}

for (const path of ["/no-such-page/", "/projects/no-such/"]) {
  test(`${path} serves the exported 404, whose bar leads into the page and whose link leads home`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    expect(await response?.text()).toBe(await readFile("out/404.html", "utf8"));
    expect(await readHead(page, "404.html")).toMatchObject({
      title: `${notFoundCopy.heading} | ${profile.name}`,
      description: notFoundCopy.description,
    });

    const bar = page.getByRole("banner");
    await expect(bar.getByRole("link", { name: profile.name })).toHaveAttribute("href", `/#${intro.id}`);
    const nav = bar.getByRole("navigation", { name: "Sections" });
    for (const { id, label } of linked) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", `/#${id}`);
    }

    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: notFoundCopy.heading, level: 1 })).toBeVisible();
    const homeLink = main.getByRole("link", { name: notFoundCopy.homeLink });
    await expect(homeLink).toHaveAttribute("href", "/");
    await homeLink.click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: profile.name, level: 1 })).toBeVisible();
  });
}

test("the 404 page's Contact link loads /#contact with focus on its heading", async ({ page }) => {
  await page.goto("/no-such-page/");
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page).toHaveURL("/#contact");
  await expect(page.locator("#contact h2")).toBeFocused();
});
