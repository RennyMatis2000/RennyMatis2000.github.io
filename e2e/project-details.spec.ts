import { expect, test } from "@playwright/test";
import { profile, projects, sections, siteOrigin } from "../content";
import { stubDemoVideo } from "./demo-video";
import { actionWidths, expectActionsFit } from "./project-actions";

test.beforeEach(async ({ page }) => stubDemoVideo(page));

const factNumberFormatter = new Intl.NumberFormat("en-AU");
const [intro, ...linked] = sections;
const navy = "rgb(15, 27, 45)";
const white = "rgb(255, 255, 255)";
const night = "rgb(18, 22, 31)";

function formatFact(value: number, label: string): string {
  return `${factNumberFormatter.format(value)} ${label}`;
}

function teamLabels(team: (typeof projects)[number]["team"]): string[] {
  if (team.size > 1) return [`Team of ${team.size}`];
  return /\bsolo\b/i.test(team.role) ? [] : ["Solo"];
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`project detail pages with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled });

    for (const project of projects) {
      test(`/projects/${project.slug}/ renders all sourced sections in order with matching theme and bar`, async ({
        page,
      }) => {
        await page.goto(`/projects/${project.slug}/`);

        await expect(page).toHaveTitle(`${project.title} | ${profile.name}`);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", project.problem);
        await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
          "content",
          new URL(`/og/${project.slug}.png`, siteOrigin).href,
        );

        const bar = page.getByRole("banner");
        await expect(bar).toHaveCSS("background-color", navy);
        await expect(bar.getByRole("link", { name: profile.name })).toHaveAttribute("href", `/#${intro.id}`);
        for (const { id, label } of linked) {
          await expect(
            bar.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: label, exact: true }),
          ).toHaveAttribute("href", `/#${id}`);
        }
        await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);

        const main = page.getByRole("main");
        const h1 = main.getByRole("heading", { level: 1, name: project.title });
        await expect(h1).toBeVisible();
        await expect(main.getByRole("heading", { level: 1 })).toHaveCount(1);

        const expectedH2 = [
          "The problem",
          "What it solved",
          ...(project.demoEmbedUrl ? ["Demonstration"] : []),
          "Results in numbers",
          "What I built",
          ...(project.limitations !== undefined ? ["Known limitations"] : []),
        ];
        await expect(main.getByRole("heading", { level: 2 })).toHaveText(expectedH2);
        if (project.demoEmbedUrl) {
          const player = main.locator("section#demonstration iframe");
          await expect(player).toHaveAttribute("src", project.demoEmbedUrl);
          await expect(player).toHaveAttribute("title", `${project.title} demonstration video`);
          await expect(player).toHaveAttribute("loading", "lazy");
          await expect(player).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
          await expect(player).toHaveAttribute(
            "allow",
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
          );
          await expect(player).toHaveAttribute("allowfullscreen");
        } else {
          await expect(main.locator("#demonstration, iframe")).toHaveCount(0);
        }
        const toggle = main.locator("details summary");
        await expect(toggle).toHaveText("How it works");
        await expect(main.getByRole("heading", { level: 3 })).toHaveCount(0);
        await expect(main.getByRole("list", { name: "Tech stack" }).getByRole("listitem")).toHaveText([
          ...project.stack,
        ]);
        await toggle.focus();
        await page.keyboard.press("Enter");
        await expect(main.getByRole("heading", { level: 3 })).toHaveText(project.stages.map(({ label }) => label));
        await page.keyboard.press("Space");
        await expect(main.getByRole("heading", { level: 3 })).toHaveCount(0);

        const image = main.getByRole("img", { name: project.image.alt, exact: true });
        await expect(image).toBeVisible();
        await expect(image).toHaveAttribute("src", project.image.src);

        const content = ((await main.textContent()) ?? "").replaceAll(/\s+/g, " ");
        const pieces = [
          "Back to projects",
          project.title,
          project.team.role,
          ...teamLabels(project.team),
          String(project.year),
          project.category,
          "The problem",
          project.problem,
          "What it solved",
          project.solved,
          ...(project.demoEmbedUrl ? ["Demonstration"] : []),
          "Results in numbers",
          ...project.facts.map(({ value, label }) => formatFact(value, label)),
          "What I built",
          project.ownership,
          ...project.stack,
          "How it works",
          ...project.stages.flatMap((stage) => [stage.label, ...(stage.meta ? [stage.meta] : []), stage.step]),
          project.figureCaption,
          ...(project.limitations !== undefined ? ["Known limitations", ...project.limitations] : []),
        ];
        let offset = 0;
        for (const piece of pieces) {
          const at = content.indexOf(piece, offset);
          expect({ piece, inOrder: at >= offset }).toEqual({ piece, inOrder: true });
          offset = at + piece.length;
        }

        if (project.limitations === undefined) {
          await expect(main.getByRole("heading", { name: "Known limitations" })).toHaveCount(0);
        }

        const backLinks = main.getByRole("link", { name: /Back to projects/i });
        await expect(backLinks).toHaveCount(2);
        for (const link of await backLinks.all()) {
          await expect(link).toHaveAttribute("href", `/#${project.slug}`);
          const box = await link.boundingBox();
          expect(box?.height).toBeGreaterThanOrEqual(44);
        }

        if (project.repo.visibility === "public") {
          const repoLinks = main.getByRole("link", {
            name: `View repository on GitHub for ${project.title} (opens in a new tab)`,
          });
          await expect(repoLinks).toHaveCount(2);
          for (const link of await repoLinks.all()) {
            await expect(link).toHaveAttribute("href", project.repo.url);
            await expect(link).toHaveAttribute("target", "_blank");
            await expect(link).toHaveAttribute("rel", "noopener");
            const box = await link.boundingBox();
            expect(box?.height).toBeGreaterThanOrEqual(44);
          }
          for (const { value, label, source } of project.facts) {
            await expect(main.getByRole("link", { name: formatFact(value, label), exact: true })).toHaveAttribute(
              "href",
              source,
            );
          }
        } else {
          await expect(main.getByText("Private repository", { exact: true })).toHaveCount(2);
          await expect(main.getByRole("link")).toHaveCount(2);
          const html = await main.innerHTML();
          expect(html).not.toContain(project.repo.url);
          expect(html).not.toContain(project.outcome.source);
          for (const { source } of project.facts) expect(html).not.toContain(source);
        }
      });
    }
  });
}

test("project detail page fonts, theme toggle, Back to projects, and 404 route work cleanly", async ({ page }) => {
  const sample = projects[1] ?? projects[0];
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(`/projects/${sample.slug}/`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  const fonts = await page.evaluate(() => {
    const h1 = document.querySelector("main h1");
    const body = document.querySelector("main p");
    if (!h1 || !body) throw new Error("Missing project detail typography");
    const h1Style = getComputedStyle(h1);
    const bodyStyle = getComputedStyle(body);
    const monoCount = Array.from(document.querySelectorAll("main *")).filter((el) =>
      /mono/i.test(getComputedStyle(el).fontFamily),
    ).length;
    return {
      h1Family: h1Style.fontFamily,
      h1Style: h1Style.fontStyle,
      h1Weight: h1Style.fontWeight,
      bodyFamily: bodyStyle.fontFamily,
      monoCount,
    };
  });
  expect(fonts.h1Family).toMatch(/Newsreader/i);
  expect(fonts.h1Style).toBe("normal");
  expect(fonts.h1Weight).toBe("500");
  expect(fonts.bodyFamily).toMatch(/Public Sans/i);
  expect(fonts.monoCount).toBe(0);

  await expect(page.locator("body")).toHaveCSS("background-color", white);
  await page.getByRole("banner").getByRole("button", { name: "Dark theme" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", night);
  await page.getByRole("banner").getByRole("button", { name: "Light theme" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", white);

  await page
    .getByRole("main")
    .getByRole("link", { name: /Back to projects/i })
    .first()
    .click();
  await expect(page).toHaveURL(`/#${sample.slug}`);

  const unknown = await page.goto("/projects/no-such/");
  expect(unknown?.status()).toBe(404);
});

test.describe("project detail hero at 1440x900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const project of projects) {
    test(`/projects/${project.slug}/ shows the demonstration or results first, before the wide screenshot`, async ({
      page,
    }) => {
      await page.goto(`/projects/${project.slug}/`);
      const main = page.getByRole("main");
      const meta = main.locator("[data-project-meta] > span");
      await expect(meta).toHaveText([
        project.team.role,
        ...teamLabels(project.team),
        String(project.year),
        project.category,
      ]);

      const outcome = main.locator("[data-project-outcome]");
      await expect(outcome).toBeVisible();
      await expect(outcome.getByRole("listitem")).toHaveText(
        project.facts.map(({ value, label }) => formatFact(value, label)),
      );
      if (project.demoEmbedUrl) {
        await expect(main.locator("#demonstration iframe")).toBeInViewport();
      } else {
        await expect(outcome).toBeInViewport({ ratio: 1 });
        await expect(main.locator("#detail-built + p")).toBeInViewport({ ratio: 1 });
      }
      await expect(outcome).toHaveCSS("border-bottom-width", "0px");
      await expect(outcome).toHaveCSS("border-top-width", "0px");
      await expect(main.locator("[data-project-facts]")).toHaveCSS("border-bottom-width", "0px");

      const layout = await page.evaluate(() => {
        const box = (selector: string) => {
          const element = document.querySelector(selector);
          if (element === null) throw new Error(`Missing ${selector}`);
          return element.getBoundingClientRect();
        };
        const title = box("main h1");
        const out = box("[data-project-outcome]");
        const image = box("[data-project-shot] img");
        const problem = box("[data-project-problem] p");
        return {
          outcomeBelowTitle: out.top >= title.bottom,
          outcomeAboveImage: out.bottom <= image.top,
          imageWidth: image.width,
          problemWidth: problem.width,
        };
      });
      expect(layout.outcomeBelowTitle).toBe(true);
      expect(layout.outcomeAboveImage).toBe(true);
      expect(layout.imageWidth).toBeGreaterThanOrEqual(940);
      expect(layout.imageWidth).toBeLessThanOrEqual(1000);
      expect(layout.problemWidth).toBeLessThan(layout.imageWidth * 0.8);
    });
  }
});

test.describe("project detail pages fit every width without horizontal overflow", () => {
  const cases = [
    { width: 320, height: 720, rootFont: "200%" },
    { width: 320, height: 720, rootFont: "100%" },
    { width: 768, height: 1024, rootFont: "100%" },
    { width: 1280, height: 720, rootFont: "100%" },
    { width: 1440, height: 900, rootFont: "100%" },
  ];
  for (const { width, height, rootFont } of cases) {
    test(`at ${width}x${height} with ${rootFont} text every detail page has zero horizontal overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      for (const project of projects) {
        await page.goto(`/projects/${project.slug}/`);
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = size;
        }, rootFont);
        await expect(page.locator("[data-project-outcome]")).toBeVisible();
        if (project.demoEmbedUrl) {
          const player = await page.locator("#demonstration iframe").boundingBox();
          const column = await page.locator("[data-project-context]").boundingBox();
          if (!player || !column) throw new Error("Missing player or content column");
          expect(player.x).toBeCloseTo(column.x, 0);
          expect(player.width).toBeCloseTo(column.width, 0);
          expect(Math.abs(player.height - (player.width * 9) / 16)).toBeLessThanOrEqual(1);
        }
        if (width >= 768) {
          const rows = await page
            .locator("[data-project-outcome] li")
            .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
          expect(new Set(rows).size).toBe(1);
        }
        await page.locator("summary").click();
        await expect(page.locator("details h3").first()).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect({ slug: project.slug, overflow }).toEqual({ slug: project.slug, overflow: 0 });
      }
    });
  }
});

test.describe("chapter to detail and back", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Read project details opens the page, Back to projects lands on the chapter below the bar, and browser Back returns", async ({
    page,
  }) => {
    const sample = projects[1] ?? projects[0];
    await page.goto("/");
    await page.waitForFunction(() => {
      const link = document.querySelector("header nav a");
      return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
    });

    await page.getByRole("link", { name: `Read project details for ${sample.title}` }).click();
    await expect(page).toHaveURL(`/projects/${sample.slug}/`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1, name: sample.title })).toBeVisible();
    await expect(main.locator("[data-project-outcome]")).toBeVisible();

    await main
      .getByRole("link", { name: /Back to projects/i })
      .first()
      .click();
    await expect(page).toHaveURL(`/#${sample.slug}`);
    await expect
      .poll(() =>
        page.evaluate((id) => {
          const bar = document.querySelector("header")?.getBoundingClientRect();
          const chapter = document.getElementById(id)?.getBoundingClientRect();
          return bar !== undefined && chapter !== undefined && chapter.top >= bar.bottom && chapter.top < innerHeight;
        }, sample.slug),
      )
      .toBe(true);

    await page.keyboard.press("Tab");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const bar = document.querySelector("header")?.getBoundingClientRect();
          const active = document.activeElement;
          if (bar === undefined || active === null || active === document.body) return false;
          const box = active.getBoundingClientRect();
          return box.top >= bar.bottom && box.bottom <= innerHeight;
        }),
      )
      .toBe(true);

    await page.goBack();
    await expect(page).toHaveURL(`/projects/${sample.slug}/`);
    await expect(page.getByRole("main").getByRole("heading", { level: 1, name: sample.title })).toBeVisible();
  });
});

for (const { width, height, tag } of actionWidths) {
  test.describe(`project page action rows at ${width}x${height}`, { tag }, () => {
    test.use({ viewport: { width, height } });

    for (const project of projects) {
      test(`/projects/${project.slug}/ ends with the same row it opens with, Back to projects first`, async ({
        page,
      }) => {
        await page.goto(`/projects/${project.slug}/`);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const actions = page.locator("[data-project-actions]");
        const rows = await actions.evaluateAll((elements) =>
          elements.map((row) => {
            const frame = row.getBoundingClientRect();
            const first = row.firstElementChild?.getBoundingClientRect().top ?? frame.top;
            return Array.from(row.children, (child) => {
              const box = child.getBoundingClientRect();
              return {
                text: (child.textContent ?? "").trim(),
                left: Math.round(box.left - frame.left),
                right: Math.round(frame.right - box.right),
                middle: Math.round(box.top + box.height / 2 - first),
              };
            });
          }),
        );
        expect(rows).toHaveLength(2);
        const [top, foot] = rows;
        expect(foot).toEqual(top);
        expect(top).toHaveLength(2);
        const [back, repo] = top ?? [];
        expect(back?.text).toBe("Back to projects");
        expect(back?.left).toBe(0);
        expect(repo?.text).toBe(
          project.repo.visibility === "public" ? "View repository on GitHub" : "Private repository",
        );
        const oneLine = repo !== undefined && back !== undefined && Math.abs(repo.middle - back.middle) <= 1;
        expect(oneLine ? repo.right : repo?.left).toBe(0);
        if (width === 1440 || (width === 390 && project.repo.visibility === "private")) expect(oneLine).toBe(true);
        await expectActionsFit(actions, width);
      });
    }
  });
}

test.describe("project detail pages on a phone", { tag: "@phone" }, () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const project of projects) {
    test(`/projects/${project.slug}/ fits at 390x844 with zero horizontal overflow`, async ({ page }) => {
      await page.goto(`/projects/${project.slug}/`);
      await expect(page.getByRole("heading", { level: 1, name: project.title })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});
