import { expect, test, type Locator, type Page } from "@playwright/test";
import { profile, projects } from "../content";

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const last = projects.length - 1;

function numbered(index: number): string {
  return String(index + 1).padStart(2, "0");
}

async function ready(page: Page): Promise<void> {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator("[data-project-pip]").first()).toHaveAttribute("aria-current", "true");
}

async function centreOn(page: Page, index: number): Promise<void> {
  await page
    .locator("[data-project]")
    .nth(index)
    .evaluate((row) => {
      const box = row.getBoundingClientRect();
      scrollTo({ top: scrollY + box.top + box.height / 2 - innerHeight / 2, behavior: "instant" });
    });
}

async function expectCurrent(page: Page, index: number): Promise<void> {
  const pips = page.locator("[data-project-pip]");
  for (const [position] of projects.entries()) {
    if (position === index) await expect(pips.nth(position)).toHaveAttribute("aria-current", "true");
    else await expect(pips.nth(position)).not.toHaveAttribute("aria-current");
  }
  await expect(page.locator("[data-pip-title]")).toHaveText(projects[index]?.title ?? "");
}

function shotScale(shot: Locator): Promise<number> {
  return shot.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).a);
}

test.describe("staged desktop", () => {
  test.use({ viewport: desktop, reducedMotion: "no-preference" });

  async function step(page: Page, to: number, move: () => Promise<void>): Promise<void> {
    await move();
    await expectCurrent(page, to);
    await expect.poll(() => rowTop(page, to)).toBe(0);
  }

  function rowTop(page: Page, index: number): Promise<number> {
    return page
      .locator("[data-project]")
      .nth(index)
      .evaluate((row) => Math.round(row.getBoundingClientRect().top));
  }

  async function jump(page: Page, index: number): Promise<void> {
    const title = projects[index]?.title ?? "";
    await page.getByRole("navigation", { name: "Projects" }).getByRole("link", { name: title }).click();
    await expectCurrent(page, index);
    await expect.poll(() => rowTop(page, index)).toBe(0);
  }

  test("shows one pip per project and a whole project at a time", async ({ page }) => {
    await ready(page);
    await expect(page.locator("html")).toHaveAttribute("data-layout", "staged");
    const pips = page.getByRole("navigation", { name: "Projects" }).getByRole("link");
    await expect(pips).toHaveText(projects.map(({ title }) => title));
    await expect(page.locator("[data-tick]")).toHaveCount(projects.length);
    await expect(page.getByRole("button", { name: /scrolling/i, includeHidden: true })).toHaveCount(0);
    const view = page.viewportSize()?.height ?? 0;
    for (const [index, row] of (await page.locator("[data-project]").all()).entries()) {
      expect((await row.boundingBox())?.height).toBe(view);
      if (index === 0) await expect(row).not.toHaveAttribute("inert");
      else await expect(row).toHaveAttribute("inert", "");
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(view);
  });

  test("a wheel notch, an arrow and a Page key each move one project, looping past either end", async ({ page }) => {
    await ready(page);
    await page.evaluate(() => {
      addEventListener("wheel", (event) => Object.assign(window, { wheelPrevented: event.defaultPrevented }));
    });
    await page.mouse.move(900, 450);
    await step(page, 1, () => page.mouse.wheel(0, 120));
    expect(await page.evaluate(() => Reflect.get(window, "wheelPrevented"))).toBe(true);
    for (const index of projects.keys()) {
      if (index > 1) await step(page, index, () => page.keyboard.press("ArrowDown"));
    }
    await step(page, 0, () => page.keyboard.press("PageDown"));
    await step(page, last, () => page.mouse.wheel(0, -120));
    await step(page, last - 1, () => page.keyboard.press("PageUp"));
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test("moving on from a focused card hands focus to the heading", async ({ page }) => {
    const from = projects.findIndex(({ repo }) => repo.visibility === "public");
    expect(from).toBeGreaterThanOrEqual(0);
    await ready(page);
    if (from > 0) await jump(page, from);
    await page
      .getByRole("article", { name: projects[from]?.title ?? "" })
      .getByRole("link")
      .first()
      .focus();
    await page.mouse.move(900, 450);
    await step(page, (from + 1) % projects.length, () => page.mouse.wheel(0, 120));
    await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeFocused();
    await step(page, (from + 2) % projects.length, () => page.keyboard.press("ArrowDown"));
  });

  test("a pip jumps to its project without changing the address", async ({ page }) => {
    await ready(page);
    await jump(page, last);
    await expect(page.locator("[data-project]").nth(last)).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(new URL(page.url()).hash).toBe("");
  });

  test("every card is whole from the start and the screenshot in view is the largest", async ({ page }) => {
    await ready(page);
    const cards = page.getByRole("article", { includeHidden: true });
    await expect(cards).toHaveCount(projects.length);
    for (const card of await cards.all()) {
      await expect(card).toHaveCSS("opacity", "1");
      await expect(card).toHaveCSS("transform", "none");
    }

    await jump(page, 1);
    const shots = page.locator("[data-project-shot]");
    await expect.poll(() => shotScale(shots.nth(1))).toBeCloseTo(1, 2);
    expect(await shotScale(shots.nth(0))).toBeLessThan(1);
    expect(await shotScale(shots.nth(2))).toBeLessThan(1);
  });

  test("cards sit on a raised, bordered surface", async ({ page }) => {
    await ready(page);
    const pageBackground = await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor);
    for (const card of await page.getByRole("article", { includeHidden: true }).all()) {
      await expect(card).not.toHaveCSS("background-color", pageBackground);
      await expect(card).toHaveCSS("border-top-width", "1px");
      await expect(card).not.toHaveCSS("box-shadow", "none");
    }
  });

  test("only the View code on GitHub button opens a project's code, in a new tab, and a private one opens nothing", async ({
    page,
    context,
  }) => {
    for (const { repo } of projects) {
      await context.route(repo.url, (route) =>
        route.fulfill({ contentType: "text/html", body: "<title>Repo</title>" }),
      );
    }
    let opened = 0;
    context.on("page", () => {
      opened += 1;
    });
    await ready(page);
    let expected = 0;
    for (const [index, project] of projects.entries()) {
      await jump(page, index);
      await page.getByRole("img", { name: project.image.alt, exact: true }).click();
      await page.getByText(project.purpose, { exact: true }).click();
      if (project.repo.visibility === "private") {
        const card = page.getByRole("article", { name: project.title });
        await card.getByText("Private repository", { exact: true }).click();
        await expect(card.getByRole("link")).toHaveCount(0);
        expect(opened).toBe(expected);
        await expect(page).toHaveURL("/");
        continue;
      }
      const button = page.getByRole("link", { name: `View code on GitHub for ${project.title} (opens in a new tab)` });
      const [tab] = await Promise.all([context.waitForEvent("page"), button.click()]);
      expected += 1;
      expect(opened).toBe(expected);
      await expect(tab).toHaveURL(project.repo.url);
      expect(await tab.evaluate(() => window.opener === null)).toBe(true);
      await tab.close();
      await expect(page).toHaveURL("/");
    }
  });

  test("a fresh load fetches each screenshot once", async ({ page }) => {
    const fetched: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/projects/")) fetched.push(new URL(request.url()).pathname);
    });
    await ready(page);
    for (const index of projects.keys()) await jump(page, index);
    await expect.poll(() => new Set(fetched.map((path) => path.replace("/compact/", "/"))).size).toBe(projects.length);
    expect(fetched).toHaveLength(new Set(fetched).size);
  });

  test("a dot travels down the panel's foot with the projects, leaving at the bottom and coming back at the top as they loop", async ({
    page,
  }) => {
    await ready(page);
    const labels = page.locator("[data-project-slider] [data-roll-item]");
    await expect(labels).toHaveCount(projects.length);
    await expect(labels.nth(0)).toBeInViewport();
    const dot = page.locator("[data-slider-dot]");
    const offset = (): Promise<number> =>
      dot.evaluate((element) => {
        const track = element.closest("[data-slider-track]")?.getBoundingClientRect().top ?? 0;
        return Math.round(element.getBoundingClientRect().top - track);
      });
    const end = await dot.evaluate((element) => {
      const track = element.closest("[data-slider-track]")?.getBoundingClientRect().height ?? 0;
      return Math.round(track - element.getBoundingClientRect().height);
    });
    expect(end).toBeGreaterThan(40);
    expect(await offset()).toBe(0);

    await jump(page, last);
    await expect.poll(async () => Math.abs((await offset()) - end)).toBeLessThanOrEqual(1);
    const travel = dot.evaluate(
      (element) =>
        new Promise<number[]>((resolve) => {
          const seen: number[] = [];
          const started = performance.now();
          const sample = (): void => {
            const track = element.closest("[data-slider-track]")?.getBoundingClientRect().top ?? 0;
            seen.push(Math.round(element.getBoundingClientRect().top - track));
            if (performance.now() - started < 1500) requestAnimationFrame(sample);
            else resolve(seen);
          };
          requestAnimationFrame(sample);
        }),
    );
    await page.mouse.move(900, 450);
    await step(page, 0, () => page.mouse.wheel(0, 120));
    const seen = await travel;
    const overshoot = end / last / 2;
    expect(Math.max(...seen)).toBeGreaterThan(end + overshoot / 2);
    expect(Math.min(...seen)).toBeLessThan(-overshoot / 2);
    await expect.poll(offset).toBe(0);
    await expect(labels.nth(0)).toHaveText(`${numbered(0)} / ${numbered(last)}${projects[0]?.title ?? ""}`);
  });

  test("the title of the project in view sits beside the Projects heading, also with the side panel folded", async ({
    page,
  }) => {
    await ready(page);
    const named = page.locator("[data-stage-title]");
    await expect(named).toHaveAttribute("aria-hidden", "true");
    await expect(named.locator("[data-roll-item]")).toHaveCount(projects.length);
    const shown = (): Promise<string[]> =>
      named.evaluate((box) => {
        const frame = box.getBoundingClientRect();
        return Array.from(box.querySelectorAll("[data-roll-item]"))
          .filter((item) => {
            const { top, bottom } = item.getBoundingClientRect();
            return top >= frame.top - 1 && bottom <= frame.bottom + 1;
          })
          .map((item) => item.textContent ?? "");
      });
    await expect.poll(shown).toEqual([projects[0]?.title]);
    const heading = await page.getByRole("heading", { level: 1, name: "Projects" }).boundingBox();
    const box = await named.boundingBox();
    expect(
      Math.abs((box?.y ?? 0) + (box?.height ?? 0) / 2 - ((heading?.y ?? 0) + (heading?.height ?? 0) / 2)),
    ).toBeLessThanOrEqual(4);
    expect(box?.x ?? 0).toBeGreaterThan((heading?.x ?? 0) + (heading?.width ?? 0));

    await jump(page, last);
    await expect.poll(shown).toEqual([projects[last]?.title]);
    await page.getByRole("button", { name: "Side panel" }).click();
    await expect(page.getByRole("banner")).toHaveAttribute("data-collapsed", "");
    await expect(named).toBeInViewport();
    await expect.poll(shown).toEqual([projects[last]?.title]);
  });

  test("the side panel slides out to a rail that shows the name, and back, taking the page with it", async ({
    page,
  }) => {
    await ready(page);
    const toggle = page.getByRole("button", { name: "Side panel" });
    const main = page.getByRole("main");
    const railName = page.locator("[data-rail-name]");
    const left = (): Promise<number> => main.evaluate((element) => element.getBoundingClientRect().left);
    const open = await left();
    expect(open).toBeGreaterThanOrEqual(320);
    await expect(railName).toHaveCSS("opacity", "0");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("banner")).toHaveAttribute("data-collapsed", "");
    await expect(page.locator("#site-panel")).toHaveAttribute("inert", "");
    await expect.poll(left).toBe(64);
    await expect(toggle).toBeFocused();
    await expect(railName).toHaveText(profile.name);
    await expect(railName).toHaveCSS("opacity", "1");
    await expect(railName).toHaveCSS("writing-mode", "vertical-rl");
    const rail = await railName.boundingBox();
    expect((rail?.x ?? 0) + (rail?.width ?? 0)).toBeLessThanOrEqual(64);
    expect(rail?.height ?? 0).toBeGreaterThan(rail?.width ?? 0);

    await toggle.press("Enter");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#site-panel")).not.toHaveAttribute("inert");
    await expect.poll(left).toBe(open);
    await expect(railName).toHaveCSS("opacity", "0");
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: phone, reducedMotion: "no-preference" });

  test("the pips stick under the bar and name the project in view", async ({ page }) => {
    await ready(page);
    await expect(page.locator("html")).toHaveAttribute("data-layout", "stacked");
    const pips = page.getByRole("navigation", { name: "Projects" });
    await expect(pips.getByRole("link")).toHaveCount(projects.length);

    for (const index of projects.keys()) {
      await centreOn(page, index);
      await expectCurrent(page, index);
      await expect(page.locator("[data-pip-title]")).toHaveText(projects[index]?.title ?? "");
      await expect(pips).not.toContainText(/\d+ \/ \d+/);
      const stuck = await pips.evaluate(
        (nav) => nav.getBoundingClientRect().top - parseFloat(getComputedStyle(nav).top),
      );
      expect(Math.abs(stuck)).toBeLessThanOrEqual(1);
      await expect(page.getByRole("button", { name: "Menu" })).toBeInViewport();
    }
  });

  test("a line under the bar starts empty and fills as the page moves through the projects", async ({ page }) => {
    await ready(page);
    const line = page.locator("[data-slider-line]");
    const fill = (): Promise<number> =>
      line.evaluate((element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).a);
    expect(await fill()).toBeCloseTo(0, 2);
    const filled: number[] = [];
    for (const index of projects.keys()) {
      await centreOn(page, index);
      await expectCurrent(page, index);
      filled.push(await fill());
    }
    expect(filled).toEqual([...filled].sort((a, b) => a - b));
    expect(filled.at(-1)).toBeCloseTo(1, 1);
    await expect(line).toBeVisible();
  });

  test("the open menu dims the page and hides the line under the bar", async ({ page }) => {
    await ready(page);
    const line = page.locator("[data-slider-line]");
    const scrim = page.locator("[data-scrim]");
    await expect(line).toHaveCSS("opacity", "1");
    await expect(scrim).toHaveCSS("opacity", "0");

    await page.getByRole("button", { name: "Menu" }).click();
    await expect(line).toHaveCSS("opacity", "0");
    await expect(scrim).toHaveCSS("opacity", "1");
    await scrim.click({ position: { x: 20, y: 600 } });
    await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("too narrow for a whole card beside the panel", () => {
  const narrow = { width: 1100, height: 900 };
  test.use({ viewport: narrow, reducedMotion: "no-preference" });

  test("/ is the scrolling column, and unfolding the panel over a stepping page switches to it", async ({ page }) => {
    await ready(page);
    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-layout", "stacked");

    await page.setViewportSize(desktop);
    await expect(root).toHaveAttribute("data-layout", "staged");
    const side = page.getByRole("button", { name: "Side panel" });
    await side.click();
    await expect(page.getByRole("banner")).toHaveAttribute("data-collapsed", "");
    await page.setViewportSize(narrow);
    await expect(root).toHaveAttribute("data-layout", "staged");

    await side.click();
    await expect(root).toHaveAttribute("data-layout", "stacked");
    await page.keyboard.press("End");
    await expect(page.getByRole("link", { name: /^View code on GitHub for / }).last()).toBeInViewport();
  });
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`room for the open panel but not the folded one, motion ${reducedMotion}`, () => {
    test.use({ viewport: { width: 1900, height: 900 }, reducedMotion });

    test("folding the panel stacks the page once and the page keeps responding", async ({ page }) => {
      await ready(page);
      const root = page.locator("html");
      await expect(root).toHaveAttribute("data-layout", "staged");
      await page.evaluate(() => {
        const switches: string[] = [];
        Object.assign(window, { switches });
        new MutationObserver(() => switches.push(document.documentElement.dataset.layout ?? "")).observe(
          document.documentElement,
          { attributeFilter: ["data-layout"] },
        );
      });

      await page.getByRole("button", { name: "Side panel" }).click();
      const answer = await Promise.race([
        page.evaluate(() => new Promise((resolve) => setTimeout(() => resolve("responding"), 500))),
        new Promise((resolve) => setTimeout(() => resolve("frozen"), 4000)),
      ]);
      expect(answer).toBe("responding");
      expect(await page.evaluate(() => Reflect.get(window, "switches"))).toEqual(["stacked"]);
      await expect(page.getByRole("banner")).toHaveAttribute("data-collapsed", "");
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "true");
    });
  });
}

test.describe("staged touch screen", () => {
  test.use({ viewport: desktop, hasTouch: true, reducedMotion: "no-preference" });

  test("a swipe that starts on a card moves one project, and the next click on its code button still opens it", async ({
    page,
    context,
  }) => {
    await context.route(projects[1]?.repo.url ?? "", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>Repo</title>" }),
    );
    await ready(page);
    const cdp = await context.newCDPSession(page);
    const x = 500;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: 600 }] });
    for (let y = 560; y >= 200; y -= 40) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expectCurrent(page, 1);
    await expect
      .poll(() =>
        page
          .locator("[data-project]")
          .nth(1)
          .evaluate((row) => row.getBoundingClientRect().top),
      )
      .toBe(0);

    const button = await page
      .getByRole("link", { name: `View code on GitHub for ${projects[1]?.title ?? ""} (opens in a new tab)` })
      .boundingBox();
    if (button === null) throw new Error("The second project's code button is not on screen");
    const opened = context.waitForEvent("page");
    await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
    expect((await opened).url()).toBe(projects[1]?.repo.url);
  });
});
