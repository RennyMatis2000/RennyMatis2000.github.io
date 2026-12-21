import { expect, test, type Page } from "@playwright/test";
import { projects } from "../content";
import { stubDemoVideo } from "./demo-video";
import { actionWidths, expectActionsFit, expectChapterActions } from "./project-actions";

const wideSizes = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
];

async function waitForHydration(page: Page) {
  await expect(page.locator("[data-project-row]")).toHaveAttribute("data-ready", "");
}

async function expectCardClearOfBar(page: Page, slug: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((target) => {
        const bar = document.querySelector("header")?.getBoundingClientRect();
        const article = document.getElementById(target)?.getBoundingClientRect();
        if (bar === undefined || article === undefined) return false;
        return article.top >= bar.bottom - 1 && article.top <= innerHeight;
      }, slug),
    )
    .toBe(true);
}

for (const viewport of wideSizes) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("the row lists every project and each chapter alternates text and screenshot and loads clear of the bar", async ({
      page,
    }) => {
      await page.goto("/");
      await waitForHydration(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));

      await expect(page.getByRole("navigation", { name: "Projects" })).toHaveCount(0);
      await expect(page.locator("[data-project-pips]")).toHaveCount(0);

      await expect(page.locator("[data-problems-list]")).toHaveCount(0);
      const rowCards = page.locator("[data-project-row] [data-slide] > a");
      await expect(rowCards).toHaveCount(projects.length);
      for (const [index, project] of projects.entries()) {
        await expect(rowCards.nth(index)).toHaveAttribute("href", `/projects/${project.slug}/`);
        await expect(rowCards.nth(index)).toContainText(project.cardQuestion);
      }
      const rowBox = await page.locator("[data-project-row]").boundingBox();
      const firstArticle = await page.locator("article[data-card]").first().boundingBox();
      if (rowBox === null || firstArticle === null) throw new Error("Missing row or first chapter");
      expect(firstArticle.y).toBeGreaterThan(rowBox.y + rowBox.height);

      for (const project of projects) {
        await page.goto(`/#${project.slug}`);
        await waitForHydration(page);
        await expect(page.locator(`#${project.slug} h3`)).toHaveAttribute("tabindex", "-1");
        await expectCardClearOfBar(page, project.slug);
      }
      await page.goto("/");
      await waitForHydration(page);

      for (const [index, project] of projects.entries()) {
        const card = page.locator("#" + project.slug);
        const img = card.locator("figure img");
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
        const box = await img.boundingBox();
        const title = await card.locator("h3").boundingBox();
        if (!box || !title) throw new Error(project.title);
        expect(box.width / box.height).toBeCloseTo(project.image.width / project.image.height, 1);
        expect(index % 2 ? box.x + box.width < title.x : title.x + title.width < box.x).toBe(true);
        await expect(card.locator("figcaption")).toContainText(project.outcome.label);
      }
    });

    test("Tab through the row and a card keeps every focused element and its outline inside the viewport below the bar", async ({
      page,
      browserName,
    }) => {
      await page.goto("/");
      await waitForHydration(page);

      const expectActiveClear = async (label: string): Promise<void> => {
        await expect
          .poll(
            () =>
              page.evaluate(() => {
                const active = document.activeElement;
                const bar = document.querySelector("header")?.getBoundingClientRect();
                if (active === null || active === document.body || bar === undefined) return false;
                const rect = active.getBoundingClientRect();
                const style = getComputedStyle(active);
                const width = style.outlineStyle === "none" ? 0 : Number.parseFloat(style.outlineWidth) || 0;
                const offset = Number.parseFloat(style.outlineOffset) || 0;
                const outline = Math.max(5, Math.ceil(width + Math.max(0, offset)));
                return rect.top - outline >= bar.bottom && rect.bottom + outline <= innerHeight;
              }),
            { message: label },
          )
          .toBe(true);
      };

      const row = page.locator("[data-project-row]");
      await expect(row).toHaveAttribute("data-ready", "");
      const rowStops = [
        row.locator("[data-slide]:not([inert]) > a"),
        row.getByRole("button", { name: "Previous", exact: true }),
        row.getByRole("button", { name: "Next", exact: true }),
      ];
      await rowStops[0]?.scrollIntoViewIfNeeded();
      await rowStops[0]?.focus();
      for (const [i, stop] of rowStops.entries()) {
        await expect(stop).toBeFocused();
        await expectActiveClear(`Row stop ${i + 1} clear of bar and bottom edge`);
        const next = rowStops[i + 1];
        if (next === undefined) continue;
        if (browserName === "webkit") await next.focus();
        else await page.keyboard.press("Tab");
      }

      const capstone = page.locator("#capstone");
      const links = capstone.getByRole("link");
      const chapterLinks = await links.count();
      expect(chapterLinks).toBe(2);

      const firstLink = links.first();
      await firstLink.scrollIntoViewIfNeeded();
      await firstLink.focus();

      for (let i = 0; i < chapterLinks; i += 1) {
        await expectActiveClear(`Tab stop ${i + 1} clear of bar and bottom edge`);
        if (i < chapterLinks - 1) {
          if (browserName === "webkit") await links.nth(i + 1).focus();
          else await page.keyboard.press("Tab");
        }
      }

      await page.evaluate(() => {
        const link = document.querySelector("#capstone a");
        if (link !== null) {
          const top = link.getBoundingClientRect().top + scrollY;
          scrollTo({ top: Math.max(0, top - 20), behavior: "instant" });
        }
      });
      if (browserName === "webkit") await firstLink.focus();
      else await page.keyboard.press("Shift+Tab");
      await expectActiveClear("focus return clear of bar and bottom edge");
    });

    test("clicking a link partly below the bottom edge or just below the bar works in one click without scrolling away", async ({
      page,
    }) => {
      await page.goto("/");
      await waitForHydration(page);

      const repoLink = page.locator("#capstone").getByRole("link", {
        name: "View repository on GitHub for Student Risk and Advisor Briefing (opens in a new tab)",
      });
      await repoLink.evaluate((link) => {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          link.setAttribute("data-clicked", "true");
        });
      });
      const repoTop = await repoLink.evaluate((el) => el.getBoundingClientRect().top + scrollY);
      await page.evaluate(
        (top) => scrollTo({ top: Math.max(0, Math.round(top - (innerHeight - 12))), behavior: "instant" }),
        repoTop,
      );
      const scrollBeforeRepo = await page.evaluate(() => scrollY);
      const repoBox = await repoLink.boundingBox();
      if (repoBox === null) throw new Error("Missing repo link box");
      await page.mouse.click(repoBox.x + 20, repoBox.y + 6);
      await expect(repoLink).toHaveAttribute("data-clicked", "true");
      expect(await page.evaluate(() => scrollY)).toBe(scrollBeforeRepo);

      const detailsLink = page.locator("#capstone").getByRole("link").first();
      await detailsLink.evaluate((link) => {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          link.setAttribute("data-clicked", "true");
        });
      });
      const nearBarTarget = await detailsLink.evaluate((el) => {
        const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
        return Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY - (bar + 4)));
      });
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), nearBarTarget);
      const scrollBeforeDetails = await page.evaluate(() => scrollY);
      const detailsBox = await detailsLink.boundingBox();
      if (detailsBox === null) throw new Error("Missing details link box");
      await page.mouse.click(detailsBox.x + 20, detailsBox.y + 10);
      await expect(detailsLink).toHaveAttribute("data-clicked", "true");
      expect(await page.evaluate(() => scrollY)).toBe(scrollBeforeDetails);

      const nextButton = page.locator("[data-project-row]").getByRole("button", { name: "Next", exact: true });
      const nextTop = await nextButton.evaluate((el) => el.getBoundingClientRect().top + scrollY);
      await page.evaluate(
        (top) => scrollTo({ top: Math.max(0, Math.round(top - (innerHeight - 12))), behavior: "instant" }),
        nextTop,
      );
      const scrollBeforeNext = await page.evaluate(() => scrollY);
      const nextBox = await nextButton.boundingBox();
      if (nextBox === null) throw new Error("Missing Next button box");
      await page.mouse.click(nextBox.x + 20, nextBox.y + 6);
      await expect(page.locator("[data-project-row] [aria-live]")).toContainText(`project 2 of ${projects.length}`);
      expect(await page.evaluate(() => scrollY)).toBe(scrollBeforeNext);
    });
  });
}

for (const { width, height, tag } of actionWidths) {
  test.describe(`chapter actions at ${width}x${height}`, { tag }, () => {
    test.use({ viewport: { width, height } });

    test("chapter actions fit and the demonstration leaves every repository in place", async ({ page }) => {
      await page.goto("/");
      await waitForHydration(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      for (const project of projects) {
        await expectChapterActions(page.getByRole("article", { name: project.title, exact: true }), project);
      }
      const rows = page.locator("[data-actions]");
      await expectActionsFit(rows, width);
      const demos = rows.locator('a[href$="#demonstration"]');
      for (const demo of await demos.all()) {
        await expect(demo).toHaveCSS("border-top-style", "solid");
        const { height, radius, ringRadius } = await demo.evaluate((link) => ({
          height: link.getBoundingClientRect().height,
          radius: getComputedStyle(link).borderTopLeftRadius,
          ringRadius: getComputedStyle(link, "::after").borderTopLeftRadius,
        }));
        expect(Number.parseFloat(radius)).toBeGreaterThanOrEqual(height / 2);
        expect(ringRadius).toBe(radius);
      }
      const positions = () =>
        rows.evaluateAll((elements) =>
          elements.map((row) => {
            const repo = row.querySelector('[data-action="repository"]');
            if (!repo) throw new Error("Missing repository action");
            const frame = row.getBoundingClientRect();
            const box = repo.getBoundingClientRect();
            return { x: Math.round(box.left - frame.left), y: Math.round(box.top - frame.top) };
          }),
        );
      const visible = await positions();
      await page.addStyleTag({ content: '[data-actions] a[href$="#demonstration"] { display: none }' });
      for (const demo of await demos.all()) await expect(demo).toBeHidden();
      expect(visible).toEqual(await positions());
      if (width === 1440) expect(visible.every(({ y }) => y === 0)).toBe(true);
    });

    test("View demonstration lands on the Breakout Bubble player below the sticky bar", async ({ page }) => {
      await stubDemoVideo(page);
      await page.goto("/#breakout-bubble");
      await waitForHydration(page);
      const chapter = page.getByRole("article", { name: "Breakout Bubble", exact: true });
      await chapter.getByRole("link", { name: "View demonstration video for Breakout Bubble", exact: true }).click();
      await expect(page).toHaveURL("/projects/breakout-bubble/#demonstration");
      const section = page.locator("section#demonstration");
      const heading = section.getByRole("heading", { level: 2, name: "Demonstration", exact: true });
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(section.locator("iframe")).toBeInViewport({ ratio: 1 });
      const bar = await page.getByRole("banner").boundingBox();
      if (!bar) throw new Error("Missing top bar");
      expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    });
  });
}

test.describe("the project row", () => {
  const current = "[data-project-row] [data-slide]:not([inert])";

  async function openRow(page: Page): Promise<void> {
    await page.goto("/");
    await page.waitForFunction(() => document.querySelector("[data-project-row][data-ready]") !== null);
    await page.locator("[data-project-row]").scrollIntoViewIfNeeded();
  }

  async function expectCurrent(page: Page, index: number): Promise<void> {
    const project = projects[index];
    if (project === undefined) throw new Error(`Missing project ${index}`);
    await expect(page.locator("[data-project-row] [aria-live]")).toHaveText(
      `${project.title}, project ${index + 1} of ${projects.length}`,
    );
    await expect(page.locator(current)).toHaveAttribute("data-slide", project.slug);
  }

  test.describe("at 1440x900", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("drags, sideways flicks and arrow keys hop one project each, the row loops both ways and a side card comes to the middle", async ({
      page,
    }) => {
      await openRow(page);
      await expectCurrent(page, 0);
      const card = await page.locator(`${current} > a`).boundingBox();
      if (card === null) throw new Error("Missing current card");
      const y = card.y + card.height / 2;

      await page.mouse.move(card.x + card.width / 2, y);
      await page.mouse.down();
      await page.mouse.move(card.x + card.width / 2 - 240, y, { steps: 12 });
      await page.mouse.up();
      await expectCurrent(page, 1);
      await expect(page).toHaveURL("/");

      await page.mouse.move(card.x + card.width / 2, y);
      await page.mouse.wheel(60, 0);
      await expectCurrent(page, 2);
      await page.waitForTimeout(400);
      await page.mouse.wheel(-60, 0);
      await expectCurrent(page, 1);

      await page.locator(`${current} > a`).focus();
      await page.keyboard.press("ArrowRight");
      await expectCurrent(page, 2);
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      await expectCurrent(page, projects.length - 1);
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expectCurrent(page, 0);

      const right = page.locator("[data-project-row] [data-slide][inert]").first();
      const slug = await right.getAttribute("data-slide");
      await page.waitForTimeout(400);
      const box = await right.boundingBox();
      if (box === null) throw new Error("Missing side card");
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.locator(current)).toHaveAttribute("data-slide", slug ?? "");
      await expect(page).toHaveURL("/");
    });

    test("each hop glides for about 380 ms and lands with the middle card square to the screen", async ({ page }) => {
      await openRow(page);
      const middle = page.locator("[data-project-row] [data-slide]").nth(1);
      const square = "matrix(1, 0, 0, 1, 0, 0)";
      const start = await middle.evaluate((item) => getComputedStyle(item).transform);
      const recording = middle.evaluate(
        (item, { start, square }) =>
          new Promise<{ moving: number; glide: number }>((resolve) => {
            let first = 0;
            let moving = 0;
            let frames = 0;
            const record = (time: number) => {
              const transform = getComputedStyle(item).transform;
              frames += 1;
              if (transform !== start && transform !== square) {
                moving += 1;
                first ||= time;
              }
              if ((first && transform === square) || frames > 240) resolve({ moving, glide: first ? time - first : 0 });
              else requestAnimationFrame(record);
            };
            requestAnimationFrame(record);
          }),
        { start, square },
      );
      await page.getByRole("button", { name: "Next", exact: true }).click();
      const { moving, glide } = await recording;
      expect(moving).toBeGreaterThan(0);
      expect(glide).toBeGreaterThan(250);
      await expect(middle).toHaveCSS("transform", square);
      const sideOpacity = await page
        .locator("[data-project-row] [data-slide]")
        .nth(2)
        .evaluate((item) => Number(getComputedStyle(item).opacity));
      expect(sideOpacity).toBeCloseTo(0.62, 2);
    });

    test("only a centred private project shows a repository note", async ({ page }) => {
      await openRow(page);
      const privateIndex = projects.findIndex(({ repo }) => repo.visibility === "private");
      if (privateIndex === -1) {
        await expect(page.locator("[data-project-row] [data-note-for]")).toHaveCount(0);
        return;
      }
      const note = page.locator(`[data-project-row] [data-note-for="${privateIndex}"]`);
      await expect(note).toHaveCSS("opacity", "0");
      for (let index = 0; index < privateIndex; index += 1) {
        await page.getByRole("button", { name: "Next", exact: true }).click();
      }
      await expectCurrent(page, privateIndex);
      await expect(note).toHaveCSS("opacity", "1");
      await expect(page.locator(`${current} > a`)).toHaveAccessibleDescription((await note.textContent()) ?? "");
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expect(note).toHaveCSS("opacity", "0");
    });

    test("opening the middle card and coming back shows the same project", async ({ page }) => {
      await stubDemoVideo(page);
      await openRow(page);
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await expectCurrent(page, 2);
      await page.waitForTimeout(400);
      await page.locator(`${current} > a`).click();
      await expect(page).toHaveURL(`/projects/${projects[2]?.slug}/`);
      await page.goBack();
      await expectCurrent(page, 2);
    });
  });

  test.describe("on a phone", { tag: "@phone" }, () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test("a sideways swipe hops one project and a vertical swipe scrolls the page", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "Touch input is sent through the Chrome DevTools Protocol");
      await openRow(page);
      const cdp = await page.context().newCDPSession(page);
      const card = await page.locator(`${current} > a`).boundingBox();
      if (card === null) throw new Error("Missing current card");
      const swipe = async (from: { x: number; y: number }, by: { x: number; y: number }): Promise<void> => {
        for (let i = 0; i <= 16; i += 1) {
          await cdp.send("Input.dispatchTouchEvent", {
            type: i === 0 ? "touchStart" : "touchMove",
            touchPoints: [{ x: from.x + (by.x * i) / 16, y: from.y + (by.y * i) / 16, id: 0 }],
          });
          await page.waitForTimeout(12);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      const middle = { x: card.x + card.width / 2, y: card.y + card.height / 2 };
      await swipe(middle, { x: -200, y: 0 });
      await expectCurrent(page, 1);
      await swipe(middle, { x: 200, y: 0 });
      await swipe(middle, { x: 200, y: 0 });
      await expectCurrent(page, projects.length - 1);
      const top = await page.evaluate(() => scrollY);
      await swipe(middle, { x: 0, y: -240 });
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top + 100);
      await expectCurrent(page, projects.length - 1);
    });
  });

  for (const scripts of ["disabled", "blocked"] as const) {
    test.describe(`on a phone with scripts ${scripts}`, { tag: "@phone" }, () => {
      test.use({ viewport: { width: 390, height: 844 }, javaScriptEnabled: scripts !== "disabled" });

      test("the cards scroll sideways and each stays fully visible on keyboard focus", async ({
        page,
        browserName,
      }) => {
        await stubDemoVideo(page);
        if (scripts === "blocked") await page.route("**/*.js*", (route) => route.abort());
        await page.goto("/");
        const row = page.locator("[data-project-row]");
        await expect(row).not.toHaveAttribute("data-ready");
        await expect(row.getByRole("button")).toBeHidden();
        const links = row.locator("[data-slide] > a");
        await expect(links).toHaveCount(projects.length);
        await links.first().focus();
        for (let index = 0; index < projects.length; index += 1) {
          const link = links.nth(index);
          if (index > 0 && browserName === "webkit") await link.focus();
          else if (index > 0) await page.keyboard.press("Tab");
          await expect(link).toBeFocused();
          await expect
            .poll(() =>
              link.evaluate((element) => {
                const list = element.closest("ul")?.getBoundingClientRect();
                const card = element.getBoundingClientRect();
                return list !== undefined && card.left >= list.left - 1 && card.right <= list.right + 1;
              }),
            )
            .toBe(true);
        }
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(`/projects/${projects.at(-1)?.slug}/`);
      });
    });
  }
});

test.describe("scroll progression", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("scroll advances and reverses each chapter beside its stationary evidence", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    for (const project of projects) {
      const chapter = page.locator("#" + project.slug);
      await expect(chapter).toHaveAttribute("data-pinned", "");
      const start = await chapter.evaluate(
        (el) => el.getBoundingClientRect().top + scrollY - Number.parseFloat(getComputedStyle(el).scrollMarginTop),
      );
      const distance = await chapter.evaluate((el) => el.clientHeight - (el.firstElementChild?.clientHeight ?? 0));
      let imageTop: number | undefined;
      for (const index of [...project.stages.keys(), 0]) {
        await page.evaluate(
          (y) => scrollTo({ top: y, behavior: "instant" }),
          start + (distance * (index + 0.5)) / project.stages.length,
        );
        const active = chapter.locator('[aria-current="step"]');
        await expect(active.locator("strong")).toHaveText(project.stages[index]?.label ?? "");
        await expect(active).toHaveCSS("opacity", "1");
        const figure = chapter.locator("figure");
        await expect(figure).toBeInViewport({ ratio: 1 });
        const top = await figure.evaluate((el) => el.getBoundingClientRect().top);
        imageTop ??= top;
        expect(Math.abs(top - imageTop)).toBeLessThan(1);
      }
    }
  });

  for (const mode of ["forced colours", "large type", "reduced motion"]) {
    test(mode + " leaves every step in order", async ({ page, browserName }) => {
      test.skip(mode === "forced colours" && browserName === "webkit", "WebKit cannot emulate forced colours.");
      await page.goto("/");
      await waitForHydration(page);
      if (mode === "forced colours") {
        await page.emulateMedia({ forcedColors: "active" });
        for (const action of await page.locator("[data-actions] > *").all()) {
          await expect(action).toHaveCSS("border-top-width", "1px");
          await expect(action).toHaveCSS("border-top-style", "solid");
        }
      }
      if (mode === "large type") await page.addStyleTag({ content: "html {font-size:200%}" });
      if (mode === "reduced motion") await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(page.locator("[data-pinned]")).toHaveCount(0);
      await expect(page.locator("[aria-current=step]")).toHaveCount(0);
      for (const list of await page.locator("[data-card] ol").all()) {
        const intervals = await list
          .locator("li")
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
        for (const [index, item] of intervals.entries())
          expect(item.top).toBeGreaterThanOrEqual(intervals[index - 1]?.bottom ?? 0);
      }
    });
  }
});
