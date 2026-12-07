import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { contactLinks, contactSignOff, profile, projects } from "../content";

const phone = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };
const routes = [
  { path: "/", name: "Projects", end: "article a[target]" },
  { path: "/about/", name: "About", end: "section li" },
  { path: "/contact/", name: "Contact", end: "dd" },
] as const;

async function expectReadingOrder(page: Page, route: (typeof routes)[number]): Promise<void> {
  const panel = page.getByRole("banner");
  await expect(panel).toHaveCSS("position", "static");
  await expect(panel.locator("#site-panel").getByText(profile.name, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.name);
  const bounds = await page.locator("header, main :is(h1, h2, h3)").evaluateAll((elements) =>
    elements.map((element) => {
      const { top, bottom, height } = element.getBoundingClientRect();
      return { top, bottom, height };
    }),
  );
  for (const [index, box] of bounds.entries()) {
    expect(box.height).toBeGreaterThan(0);
    expect(box.top).toBeGreaterThanOrEqual(bounds[index - 1]?.bottom ?? 0);
  }

  const main = page.getByRole("main");
  if (route.path === "/") {
    await expect(main.getByRole("heading", { level: 2 })).toHaveText(projects.map((project) => project.title));
    for (const project of projects) {
      const article = main.getByRole("article", { name: project.title });
      const image = article.getByRole("img", { name: project.image.alt, exact: true });
      await expect(image).toBeVisible();
      await expect(image).toHaveAttribute("src", project.image.src);
      const purpose = article.getByText(project.purpose, { exact: true });
      await expect(purpose).toBeVisible();
      const purposeBottom = await purpose.evaluate((node) => node.getBoundingClientRect().bottom);
      expect(await image.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThanOrEqual(purposeBottom);
      const links =
        project.repo.visibility === "public" ? [...project.facts.map((fact) => fact.source), project.repo.url] : [];
      await expect(article.getByRole("link")).toHaveCount(links.length);
      for (const [position, href] of links.entries()) {
        await expect(article.getByRole("link").nth(position)).toHaveAttribute("href", href);
      }
      for (const item of [...project.built, ...project.stack]) {
        await expect(article.getByText(item, { exact: true })).toBeVisible();
      }
    }
  }
  if (route.path === "/about/") {
    await expect(main.getByRole("heading", { level: 2 })).toHaveText([
      "Introduction",
      "Selected experience",
      "Skills",
      "Education",
    ]);
  }
  if (route.path === "/contact/") {
    await expect(main.getByText(contactSignOff, { exact: true })).toBeVisible();
    await expect(main.getByRole("link", { name: contactLinks.emailMe.name })).toHaveAttribute(
      "href",
      contactLinks.emailMe.href,
    );
    await expect(main.getByRole("heading", { level: 2 })).toHaveText(["Email", "Elsewhere", "Details"]);
  }

  await page.keyboard.press("End");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY))
    .toBeLessThanOrEqual(1);
  await expect(main.locator(route.end).last()).toBeInViewport({ ratio: 1 });
}

test.describe("on a phone", () => {
  test.use({ viewport: phone });

  for (const route of routes) {
    test(`${route.path} reads top to bottom and End reaches its last content`, async ({ page }) => {
      await page.goto(route.path);
      await expect(page.locator("html")).toHaveAttribute("data-layout", "stacked");
      await expectReadingOrder(page, route);
    });
  }

  test("the Menu button opens the menu, Escape closes it and a menu link loads its page", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    const menu = page.getByRole("navigation", { name: "Main" });
    await expect(button).toBeInViewport();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#site-menu")).toHaveAttribute("inert", "");

    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(menu.getByRole("link", { name: "Projects" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();

    await button.click();
    await menu.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL("/about/");
    await expect(page.getByRole("heading", { level: 1, name: "About" })).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("on desktop without JavaScript", () => {
  test.use({ viewport: desktop, javaScriptEnabled: false });

  test("every page reads in order and the menu loads each page", async ({ page }) => {
    await page.goto("/contact/");
    for (const route of routes) {
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: route.name }).click();
      await expect(page).toHaveURL(route.path);
      await expectReadingOrder(page, route);
    }
  });
});

const textContexts = [
  { viewport: phone, javaScriptEnabled: true },
  { viewport: desktop, javaScriptEnabled: true },
  { viewport: desktop, javaScriptEnabled: false },
];

for (const options of textContexts) {
  const { viewport, javaScriptEnabled } = options;
  test.describe(`200% text at ${viewport.width} px with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use(options);

    for (const route of routes) {
      test(`${route.path} fits without clipping or horizontal scroll`, async ({ page }) => {
        await page.goto(route.path);
        const root = page.locator("html");
        await root.evaluate(async (element) => {
          await document.fonts.ready;
          element.style.fontSize = "200%";
        });
        await expect(root).toHaveCSS("font-size", "32px");
        await expect
          .poll(() =>
            page.evaluate(() => {
              const root = document.documentElement;
              const elements = Array.from(document.querySelectorAll(":is(header, main, header *, main *)"));
              const range = document.createRange();
              const outside = (box: DOMRect): boolean =>
                box.width > 0 && (box.left < 0 || box.right > root.clientWidth);
              return elements.flatMap((element) => {
                const { overflowX, overflowY, clipPath } = getComputedStyle(element);
                const clipped =
                  ((overflowX !== "visible" || clipPath !== "none") && element.scrollWidth > element.clientWidth) ||
                  ((overflowY !== "visible" || clipPath !== "none") && element.scrollHeight > element.clientHeight);
                const textOutside = Array.from(element.childNodes).some((node) => {
                  if (node.nodeType !== Node.TEXT_NODE) return false;
                  range.selectNodeContents(node);
                  return Array.from(range.getClientRects()).some(outside);
                });
                return clipped || textOutside || outside(element.getBoundingClientRect()) ? [element.tagName] : [];
              });
            }),
          )
          .toEqual([]);
        expect(await root.evaluate((element) => element.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));
        if (!javaScriptEnabled) {
          await expect(root).not.toHaveAttribute("data-layout");
          await expectReadingOrder(page, route);
        }
      });
    }
  });
}

test.describe("first paint on desktop", () => {
  test.use({ viewport: desktop });

  async function beginPartialResponse(page: Page, request: APIRequestContext): Promise<string> {
    const response = await request.get("/");
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const fitScript = /<script\b[^>]*>[^<]*\[data-fit-probe\]/u.exec(html);
    if (fitScript === null) throw new Error("Missing inline fit script in the export");

    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(60_000);
    await page.route("**/", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }), {
      times: 1,
    });
    await page.goto("/");
    await page.evaluate(
      (prefix) => {
        document.open();
        document.write(prefix);
      },
      html.slice(0, fitScript.index),
    );

    await expect(page.locator("main h1")).toBeAttached();
    expect(await page.evaluate(() => document.readyState)).toBe("loading");
    await expect(page.locator("html")).not.toHaveAttribute("data-layout");
    await expect(page.locator("body")).toHaveCSS("visibility", "hidden");
    return html.slice(fitScript.index);
  }

  test("keeps a partial HTML response hidden until the fit check runs", async ({ page, request }) => {
    const suffix = await beginPartialResponse(page, request);

    await page.evaluate((tail) => {
      document.write(tail);
      document.close();
    }, suffix);

    await expect(page.locator("body")).toHaveCSS("visibility", "visible");
    await expect(page.locator("html")).toHaveAttribute("data-layout", "staged");
    await expect(page.getByRole("banner")).toHaveCSS("position", "fixed");
  });

  test("reveals stacked content within 500 ms while parsing stays open", async ({ page, request }) => {
    await beginPartialResponse(page, request);

    await page.emulateMedia({ media: "print" });
    await expect(page.locator("main h1")).toBeVisible();
    await page.emulateMedia({ media: "screen" });
    await expect(page.locator("main h1")).toBeHidden();

    await page.clock.runFor(500);
    expect(await page.evaluate(() => document.readyState)).toBe("loading");
    await expect(page.locator("html")).toHaveAttribute("data-layout", "stacked");
    await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
    await expect(page.getByRole("banner")).toHaveCSS("position", "static");
  });
});

test.describe("forced overflow on desktop", () => {
  test.use({ viewport: desktop });

  for (const route of routes) {
    test(`${route.path} stacks once and returns to staged when it fits`, async ({ page }) => {
      await page.goto(route.path);
      const root = page.locator("html");
      await expect(root).toHaveAttribute("data-layout", "staged");
      const heading = page.getByRole("heading", { level: 1, name: route.name });
      expect((await heading.boundingBox())?.y).toBe(48);
      const changes = await page.getByRole("navigation", { name: "Main" }).evaluate(async (menu) => {
        const root = document.documentElement;
        const priorLayouts: (string | null)[] = [];
        const observer = new MutationObserver((records) =>
          priorLayouts.push(...records.map((record) => record.oldValue)),
        );
        observer.observe(root, { attributeFilter: ["data-layout"], attributeOldValue: true });
        menu.style.minHeight = "110vh";
        dispatchEvent(new Event("resize"));
        if (root.dataset.layout !== "stacked") throw new Error("Overflow was not detected during resize");

        const deadline = performance.now() + 2_000;
        await new Promise<void>((resolve) => {
          const sample = (time: number): void => {
            if (time >= deadline) resolve();
            else requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        });
        observer.disconnect();
        return priorLayouts;
      });
      expect(changes).toEqual(["staged"]);
      await expect(root).toHaveAttribute("data-layout", "stacked");
      await expect(page.getByRole("banner")).toHaveCSS("position", "static");
      await page.getByRole("navigation", { name: "Main" }).evaluate((menu) => {
        menu.style.removeProperty("min-height");
        dispatchEvent(new Event("resize"));
      });
      await expect(root).toHaveAttribute("data-layout", "staged");
    });
  }
});
