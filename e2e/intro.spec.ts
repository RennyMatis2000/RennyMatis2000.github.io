import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { contactButtons, contactLinks, introCredentialsCopy, profile, profileAvailability, projects } from "../content";
import { stubDemoVideo } from "./demo-video";

const numberFormatter = new Intl.NumberFormat("en-AU");
const viewports = [
  { width: 1440, height: 900, cover: true },
  { width: 1280, height: 720, cover: true },
  { width: 768, height: 1024, cover: false },
  { width: 390, height: 844, cover: false },
];

async function expectInFirstScreen(page: Page, locator: Locator): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  const bar = await page.getByRole("banner").boundingBox();
  const viewport = page.viewportSize();
  if (box === null || bar === null || viewport === null) throw new Error("Missing a box to measure");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

async function expectMark(link: Locator, src: string): Promise<void> {
  const shown = link.locator("img");
  await expect(shown).toHaveCount(1);
  await expect(shown).toHaveAttribute("src", src);
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
}

async function boxOf(locator: Locator, label: string) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`Missing box for ${label}`);
  return box;
}

function coverArt(page: Page): Locator {
  return page.locator("#intro [data-cover-art] img");
}

const drawingInSource = { left: 1055, top: 467, right: 2550, bottom: 1385 };
const bandCrop = { x: 884, y: 415, width: 1836 };
const sourceWidth = 2720;

async function drawingBox(art: Locator) {
  return art.evaluate(
    (img: HTMLImageElement, { drawing, crop, fullWidth }) => {
      const box = img.getBoundingClientRect();
      const fromBand = img.currentSrc.includes("/cover/cover-band-");
      const origin = fromBand ? crop : { x: 0, y: 0, width: fullWidth };
      const perSource = img.naturalWidth / origin.width;
      const scale = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
      const [positionX = 50, positionY = 50] = getComputedStyle(img)
        .objectPosition.split(" ")
        .map((value) => Number.parseFloat(value));
      const left = box.left + (box.width - img.naturalWidth * scale) * (positionX / 100);
      const top = box.top + (box.height - img.naturalHeight * scale) * (positionY / 100);
      const at = (source: number, start: number, edge: number) => edge + (source - start) * perSource * scale;
      return {
        left: at(drawing.left, origin.x, left),
        right: at(drawing.right, origin.x, left),
        top: at(drawing.top, origin.y, top),
        bottom: at(drawing.bottom, origin.y, top),
      };
    },
    { drawing: drawingInSource, crop: bandCrop, fullWidth: sourceWidth },
  );
}

async function expectDrawingInside(art: Locator, frame: { x: number; y: number; width: number; height: number }) {
  const drawing = await drawingBox(art);
  expect(drawing.left).toBeGreaterThanOrEqual(frame.x - 1);
  expect(drawing.right).toBeLessThanOrEqual(frame.x + frame.width + 1);
  expect(drawing.top).toBeGreaterThanOrEqual(frame.y - 1);
  expect(drawing.bottom).toBeLessThanOrEqual(frame.y + frame.height + 1);
  return drawing;
}

async function expectArtLoaded(page: Page): Promise<void> {
  const art = coverArt(page);
  await expect(art).toHaveAttribute("alt", "");
  await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
}

for (const viewport of viewports) {
  test.describe(`${viewport.width}x${viewport.height}`, { tag: viewport.width === 390 ? "@phone" : [] }, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test(`the first screen presents the ${viewport.cover ? "cover with its figure strip" : "picture band"}, name, claim, availability, four uniform buttons and the Degree/Stack footer`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      expect(await page.evaluate(() => scrollY)).toBe(0);
      const intro = page.getByRole("region", { name: "Intro" });

      const name = page.getByRole("heading", { level: 1 });
      await expect(name).toHaveCount(1);
      await expect(name).toHaveText(profile.name);
      await expect(intro.getByRole("heading", { level: 1 })).toHaveText(profile.name);
      await expectInFirstScreen(page, name);
      for (const line of [profile.claim, profileAvailability]) {
        await expectInFirstScreen(page, intro.getByText(line, { exact: true }));
      }
      expect(profileAvailability).toBe("Australian citizen. Brisbane, Queensland or remote. Available immediately.");

      const actionList = intro.locator("[data-intro-links]");
      const actionLinks = actionList.getByRole("link");
      await expect(actionLinks).toHaveCount(contactButtons.length);
      await expect(actionLinks).toHaveText(contactButtons.map(({ label }) => label));
      for (const { label, accessibleName, href, external } of contactButtons) {
        const link = actionList.getByRole("link", { name: accessibleName, exact: true });
        await expect(link).toHaveText(label);
        await expect(link).toHaveAttribute("href", href);
        if (external) {
          await expect(link).toHaveAttribute("target", "_blank");
          await expect(link).toHaveAttribute("rel", "noopener");
        } else {
          await expect(link).not.toHaveAttribute("target");
          await expect(link).not.toHaveAttribute("rel");
        }
        await expectInFirstScreen(page, link);
        const box = await boxOf(link, label);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }

      const credentials = intro.locator("[data-intro-credentials]");
      const credentialLinks = credentials.getByRole("link");
      await expect(credentialLinks).toHaveCount(2);
      await expect(credentialLinks.nth(0)).toHaveAttribute("href", `#${introCredentialsCopy.degree.id}`);
      await expect(credentialLinks.nth(0)).toContainText("QUT GPA 6.364/7");
      await expect(credentialLinks.nth(1)).toHaveAttribute("href", `#${introCredentialsCopy.stack.id}`);
      await expect(credentialLinks.nth(1)).toContainText(introCredentialsCopy.stack.headline);
      await expect(credentialLinks.nth(1)).toContainText("Power BI");
      for (const index of [0, 1]) {
        const box = await boxOf(credentialLinks.nth(index), "credential");
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      if (viewport.width >= 768) await expectInFirstScreen(page, credentials);

      const pdf = await page.request.get(contactLinks.resume.href);
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()["content-type"]).toBe("application/pdf");
      await expectMark(
        actionList.getByRole("link", { name: contactLinks.github.accessibleName }),
        "/icons/github-white.svg",
      );
      await expectMark(
        actionList.getByRole("link", { name: contactLinks.linkedin.accessibleName }),
        "/icons/InBug-White.png",
      );

      await expect(intro.locator("figure, [data-orbit], [data-intro-outcomes]")).toHaveCount(0);
      await expectArtLoaded(page);
      const art = await boxOf(coverArt(page), "cover art");
      const bar = await boxOf(page.getByRole("banner"), "bar");
      const nameBox = await boxOf(name, "name");
      const explore = intro.getByRole("link", { name: "Explore my work" });
      const strip = intro.getByRole("list", { name: "Project figures" });

      if (viewport.cover) {
        const cover = await boxOf(intro.locator("[data-intro-grid]"), "cover");
        expect(Math.abs(cover.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
        expect(Math.abs(cover.y + cover.height - viewport.height)).toBeLessThanOrEqual(1);
        const frame = await boxOf(intro.locator("[data-cover-art]"), "cover frame");
        expect(frame.x).toBeCloseTo(0, 1);
        expect(frame.width).toBeCloseTo(viewport.width, 0);
        const stripBox = await boxOf(strip, "figure strip");
        expect(Math.abs(frame.y - cover.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(frame.y + frame.height - stripBox.y)).toBeLessThanOrEqual(1);
        await expectDrawingInside(coverArt(page), frame);
        await expectInFirstScreen(page, explore);
        await expect(explore).toHaveAttribute("href", "#projects");

        const items = strip.getByRole("listitem");
        await expect(items).toHaveCount(projects.length);
        for (const [index, project] of projects.entries()) {
          const item = items.nth(index);
          await expectInFirstScreen(page, item);
          await expect(item).toContainText(numberFormatter.format(project.outcome.value));
          await expect(item).toContainText(project.outcome.coverLabel ?? project.outcome.label);
          await expect(item).toContainText(`${project.category}, ${project.year}`);
          const link = item.getByRole("link", { name: project.title, exact: true });
          await expect(link).toHaveAttribute("href", "#projects");
          expect((await boxOf(link, project.title)).height).toBeGreaterThanOrEqual(24);
        }
        await expect(items.first()).toContainText("6,470");
        await expect(items.first()).toContainText("NASA exoplanet records narrowed to 5 ready to observe");
        const firstItem = await boxOf(items.first(), "first strip item");
        expect(firstItem.y).toBeGreaterThan(nameBox.y + nameBox.height);
      } else {
        expect(art.x).toBe(0);
        expect(art.width).toBe(viewport.width);
        expect(Math.abs(art.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
        expect(art.y + art.height).toBeLessThan(nameBox.y);
        if (viewport.width < 640) expect(Math.abs(art.height - (viewport.width * 240) / 375)).toBeLessThanOrEqual(1);
        const drawing = await expectDrawingInside(coverArt(page), art);
        expect(Math.abs((drawing.left + drawing.right) / 2 - viewport.width / 2)).toBeLessThanOrEqual(2);

        const cover = intro.locator("[data-intro-grid]");
        const coverBox = await boxOf(cover, "cover");
        expect(coverBox.x).toBe(0);
        expect(coverBox.width).toBe(viewport.width);
        expect(Math.abs(coverBox.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
        const navy = await page.getByRole("banner").evaluate((bar) => getComputedStyle(bar).backgroundColor);
        await expect(cover).toHaveCSS("background-color", navy);
        await expect(name).toHaveCSS("color", "rgb(255, 255, 255)");
        await expect(explore).toBeHidden();
        await expect(strip).toBeHidden();
      }

      if (viewport.width === 390) {
        const buttonBoxes = await actionLinks.evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { y: r.y, width: r.width, height: r.height };
          }),
        );
        const [b0, b1, b2, b3] = buttonBoxes;
        if (b0 === undefined || b1 === undefined || b2 === undefined || b3 === undefined) {
          throw new Error("Expected four intro contact buttons");
        }
        expect(Math.abs(b0.y - b1.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(b2.y - b3.y)).toBeLessThanOrEqual(1);
        expect(b2.y).toBeGreaterThan(b0.y + b0.height - 1);
        for (const box of buttonBoxes) expect(Math.abs(box.width - b0.width)).toBeLessThanOrEqual(1);
      }
    });

    test("the name link keeps keyboard focus visible and moves focus to the unboxed Intro heading", async ({
      page,
    }) => {
      await page.goto("/");
      const home = page.getByRole("banner").getByRole("link", { name: profile.name, exact: true });
      const name = page.getByRole("heading", { level: 1, name: profile.name });
      await page.waitForFunction(() => {
        const link = document.querySelector('header a[href="#intro"]');
        return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
      });
      await page.keyboard.press("Tab");
      await home.focus();
      await expect(home).toHaveCSS("outline-style", "solid");
      await home.press("Enter");
      await expect(page).toHaveURL("/#intro");
      await expect(name).toBeFocused();
      await expect(name).toHaveCSS("outline-style", "none");

      const action = page.locator("[data-intro-links] a").first();
      await action.focus();
      await expect(action).toHaveCSS("outline-style", "solid");
      await home.click();
      await expect(name).toBeFocused();
      await expect(name).toHaveCSS("outline-style", "none");
    });

    test("each Degree and Stack link jumps to its section with the heading clear of the bar, focused and unboxed", async ({
      page,
    }) => {
      const targets = [
        { href: "#background", heading: "Background" },
        { href: "#skills", heading: "Skills" },
      ] as const;

      for (const { href, heading } of targets) {
        await page.goto("/");
        await page.waitForFunction(() => {
          const link = document.querySelector("[data-intro-credentials] a");
          return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
        });
        const cell = page.locator(`[data-intro-credentials] a[href="${href}"]`);
        await cell.click();
        await expect(page).toHaveURL(`/${href}`);
        const targetHeading = page
          .getByRole("region", { name: heading, exact: true })
          .getByRole("heading", { level: 2 });
        await expect(targetHeading).toBeFocused();
        await expect(targetHeading).toHaveCSS("outline-style", "none");
        await expect
          .poll(() =>
            targetHeading.evaluate((element) => {
              const bar = document.querySelector("header")?.getBoundingClientRect();
              const box = element.getBoundingClientRect();
              return bar !== undefined && box.top >= bar.bottom - 1 && box.bottom <= innerHeight;
            }),
          )
          .toBe(true);
      }
    });
  });
}

test.describe("tablet 768x1024 accessibility", () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`has zero axe violations in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations).toEqual([]);
    });
  }
});

const nameScaleChecks = [
  { rootFont: "100%", widths: [320, 390, 640, 768, 960, 1024, 1200, 1440] },
  { rootFont: "125%", widths: [320, 768, 960, 1024, 1080, 1440] },
  { rootFont: "200%", widths: [320, 960, 1024, 1160, 1440] },
] as const;

test("the Intro name stays unbroken within each word and the cover fits at 100%, 125% and 200% text", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  for (const { rootFont, widths } of nameScaleChecks) {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, rootFont);

      const layout = await page.evaluate(() => {
        const root = document.documentElement;
        const heading = document.querySelector("#intro h1");
        const strip = document.querySelector("#intro [data-cover-figures]");
        if (heading === null || strip === null) throw new Error("Missing Intro h1 or figure strip");
        const lines = Array.from(heading.querySelectorAll("span")).map((span) => {
          const range = document.createRange();
          range.selectNodeContents(span);
          const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
          return {
            text: span.textContent ?? "",
            rectCount: rects.length,
            top: Math.round(rects[0]?.top ?? -1),
            right: rects[0]?.right ?? -1,
            width: rects[0]?.width ?? 0,
          };
        });
        const headingRect = heading.getBoundingClientRect();
        const items = Array.from(strip.querySelectorAll("li")).map((item) => item.getBoundingClientRect());
        return {
          scrollWidth: root.scrollWidth,
          clientWidth: root.clientWidth,
          stacked: getComputedStyle(heading.querySelector("span") ?? heading).display === "block",
          headingWidth: headingRect.width,
          headingRight: headingRect.right,
          stripShown: getComputedStyle(strip).display !== "none",
          stripRight: Math.max(0, ...items.map((item) => item.right)),
          stripOverlap: items.some((item, index) => index > 0 && item.left < (items[index - 1]?.right ?? 0) - 1),
          lines,
        };
      });

      const context = `${rootFont} at ${width}px`;
      expect(layout.scrollWidth, `${context} horizontal overflow`).toBe(layout.clientWidth);
      expect(layout.headingWidth, `${context} h1 width`).toBeGreaterThan(0);
      expect(layout.headingRight, `${context} h1 inside viewport`).toBeLessThanOrEqual(layout.clientWidth);
      if (layout.stripShown) {
        expect(layout.stripRight, `${context} strip inside viewport`).toBeLessThanOrEqual(layout.clientWidth);
        expect(layout.stripOverlap, `${context} strip items overlap`).toBe(false);
      }
      expect(layout.lines, `${context} two line spans`).toHaveLength(2);
      for (const line of layout.lines) {
        expect(line.rectCount, `${context} "${line.text}" unbroken`).toBe(1);
        expect(line.width, `${context} "${line.text}" visible`).toBeGreaterThan(0);
        expect(line.right, `${context} "${line.text}" inside viewport`).toBeLessThanOrEqual(layout.clientWidth);
      }
      if (layout.stacked)
        expect(layout.lines[1]?.top, `${context} second line below first`).toBeGreaterThan(layout.lines[0]?.top ?? 0);
    }
  }
});

test.describe("desktop cover", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Explore my work and the strip's project names open Projects with that project in the middle", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForFunction(() => document.querySelector("[data-project-row][data-ready]") !== null);
    const projectsHeading = page.getByRole("main").getByRole("heading", { level: 2, name: /Projects/ });
    const status = page.locator("[data-project-row] [aria-live]");
    await page.getByRole("link", { name: "Explore my work" }).click();
    await expect(page).toHaveURL("/#projects");
    await expect(projectsHeading).toBeFocused();
    await expect(status).toHaveText(`${projects[0].title}, project 1 of ${projects.length}`);

    for (const [index, project] of [...projects.entries()].reverse()) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.locator("[data-cover-figures]").getByRole("link", { name: project.title, exact: true }).click();
      await expect(page).toHaveURL("/#projects");
      await expect(projectsHeading).toBeFocused();
      await expect(status).toHaveText(`${project.title}, project ${index + 1} of ${projects.length}`);
      await expect(page.locator("[data-project-row] [data-slide]:not([inert]) > a")).toBeInViewport();
    }
  });

  test("Explore, the strip and the row's cards work when the script download fails", async ({ page }) => {
    await stubDemoVideo(page);
    await page.route("**/*.js*", (route) => route.abort());
    await page.goto("/");
    const explore = page.getByRole("link", { name: "Explore my work" });
    await expect(explore).toHaveAttribute("href", "#projects");
    await explore.press("Enter");
    await expect(page).toHaveURL("/#projects");
    const row = page.locator("[data-project-row]");
    await expect(row).toBeInViewport();
    await expect(row.getByRole("button")).toHaveCount(0);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.locator("[data-cover-figures] a").nth(2).click();
    await expect(page).toHaveURL("/#projects");
    await row.locator("[data-slide] > a").first().click();
    await expect(page).toHaveURL(`/projects/${projects[0].slug}/`);
  });

  for (const viewport of [
    { width: 1200, height: 704 },
    { width: 1280, height: 720 },
  ]) {
    test(`the cover scrolls natively with reduced motion at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize(viewport);
      await page.goto("/");
      const explore = page.locator("[data-explore]");
      await expect(explore).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expectArtLoaded(page);
      await expectInFirstScreen(page, page.locator("[data-cover-figures]"));
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const cover = await boxOf(page.locator("[data-intro-grid]"), "cover");
      for (const delta of [16, 120]) {
        await page.mouse.wheel(0, delta);
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(delta);
        const moved = await boxOf(page.locator("[data-intro-grid]"), "cover after scrolling");
        expect(Math.abs(moved.y - (cover.y - delta))).toBeLessThanOrEqual(1);
        expect(moved.height).toBe(cover.height);
        await expect(explore).toBeVisible();
        await expect(explore).toHaveCSS("opacity", "1");
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      }
    });
  }

  test("short windows, enlarged text and print fall back to the picture band, and reduced motion keeps the cover", async ({
    page,
  }) => {
    await page.goto("/");
    const explore = page.locator("[data-explore]");
    const strip = page.locator("[data-cover-figures]");
    await expect(explore).toBeVisible();
    await page.setViewportSize({ width: 1200, height: 704 });
    await expect(explore).toBeVisible();
    await expect(strip).toBeVisible();
    await page.setViewportSize({ width: 1200, height: 703 });
    await expect(explore).toBeHidden();
    await expect(strip).toBeHidden();
    expect((await boxOf(page.locator("#intro [data-cover-art]"), "band")).width).toBe(1200);
    const band = await boxOf(coverArt(page), "band picture");
    const drawing = await expectDrawingInside(coverArt(page), band);
    expect(Math.abs((drawing.left + drawing.right) / 2 - 600)).toBeLessThanOrEqual(2);
    await page.setViewportSize({ width: 1199, height: 900 });
    await expect(strip).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(explore).toBeVisible();
    await expect(strip).toBeVisible();
    await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
    await expect(explore).toBeHidden();
    await expect(strip).toBeHidden();
    await expect(coverArt(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await expect(explore).toBeHidden();
    await expect(strip).toBeHidden();
    await expect(coverArt(page)).toBeVisible();
  });
});
