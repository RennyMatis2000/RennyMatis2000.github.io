import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { chromium, type Page } from "@playwright/test";

const baseArg = process.argv[2] ?? "http://127.0.0.1:4173";
const targetArg = process.argv[3];
const slugFlag = process.argv.find((arg) => arg.startsWith("--slug="))?.slice("--slug=".length);

async function hydrated(page: Page): Promise<void> {
  await page.locator("header[data-menu-ready]").waitFor({ state: "attached" });
}

async function captureHomeOg(page: Page, baseUrl: string, outPath: string): Promise<void> {
  const response = await page.goto(new URL("/", baseUrl).href);
  if (!response?.ok()) throw new Error("The built page could not be loaded.");
  await hydrated(page);

  await page.addStyleTag({
    content: `
      header[class],
      #intro [data-explore],
      #intro [data-intro-links],
      #intro [data-intro-credentials],
      #intro [data-cover-figures] {
        display: none;
      }

      #intro {
        padding: 0;
      }

      #intro [data-intro-grid] {
        position: relative;
        display: grid;
        grid-template-columns: 540px;
        align-content: center;
        block-size: 630px;
        margin: 0;
        padding-block: 0;
        padding-inline: 64px;
        background: var(--sys-chrome);
        isolation: isolate;
      }

      #intro [data-cover-art] {
        position: absolute;
        inset: 0;
        z-index: -1;
        margin: 0;
        background: none;
      }

      #intro [data-cover-art] img {
        position: absolute;
        inset-block: 0;
        inset-inline-end: 0;
        inline-size: auto;
        block-size: 100%;
        aspect-ratio: auto;
        mask-image: linear-gradient(90deg, transparent, #000 30%);
      }

      #intro [data-intro-text] {
        display: block;
      }

      #intro h1 {
        margin-block-end: 24px;
        font-size: 7rem;
        color: var(--ref-white);
      }

      #intro h1 span {
        display: block;
      }

      #intro [data-intro-claim] {
        max-inline-size: 32ch;
        font-size: 2.125rem;
        color: var(--ref-white);
      }

      #intro [data-intro-availability] {
        margin: 0;
        color: var(--sys-chrome-accent);
      }
    `,
  });
  const check = await page.evaluate(async () => {
    const intro = document.getElementById("intro");
    const heading = intro?.querySelector("h1");
    const claim = intro?.querySelector("[data-intro-claim]");
    const art = intro?.querySelector<HTMLImageElement>("[data-cover-art] img");
    if (!intro || !heading || !claim || !art) throw new Error("Missing Intro elements for OG capture.");
    const bandSource = intro.querySelector("[data-cover-art] source[media]");
    bandSource?.remove();
    art.loading = "eager";
    await Promise.all([document.fonts.ready, art.decode()]);
    const bounds = intro.getBoundingClientRect();
    const name = heading.getBoundingClientRect();
    const text = claim.getBoundingClientRect();
    const picture = art.getBoundingClientRect();
    return {
      width: bounds.width,
      height: bounds.height,
      nameWidth: name.width,
      nameHeight: name.height,
      artWidth: art.naturalWidth,
      artRight: Math.round(picture.right - bounds.right),
      artHeight: Math.round(picture.height),
      fits: [name, text].every(
        (rect) =>
          rect.height > 0 &&
          rect.left >= bounds.left &&
          rect.top >= bounds.top &&
          rect.right <= bounds.right &&
          rect.bottom <= bounds.bottom,
      ),
    };
  });
  if (
    check.width !== 1200 ||
    check.height !== 630 ||
    check.nameWidth < 200 ||
    check.nameHeight > 260 ||
    check.artWidth === 0 ||
    check.artRight !== 0 ||
    check.artHeight !== 630 ||
    !check.fits
  ) {
    throw new Error(`OG capture layout collapsed: ${JSON.stringify(check)}`);
  }
  mkdirSync(dirname(outPath), { recursive: true });
  await page.locator("#intro").screenshot({ path: outPath, animations: "disabled" });
}

async function captureProjectOg(page: Page, baseUrl: string, slug: string, outPath: string): Promise<void> {
  const response = await page.goto(new URL(`/projects/${slug}/`, baseUrl).href);
  if (!response?.ok()) throw new Error(`The built project page /projects/${slug}/ could not be loaded.`);
  await hydrated(page);

  await page.addStyleTag({
    content: `
      body > header[class],
      body > footer[class],
      [data-project-hero] > a,
      [data-project-actions],
      [data-project-outcome],
      [data-project-shot] figcaption,
      main article > div:not([data-project-context]),
      main section:not([data-project-problem]),
      [data-project-problem] h2 {
        display: none;
      }

      main article[class] {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 510px;
        grid-template-rows: auto auto auto;
        align-content: center;
        column-gap: 40px;
        row-gap: 18px;
        inline-size: 1200px;
        max-inline-size: 1200px;
        block-size: 630px;
        padding: 44px 56px;
        margin: 0;
      }

      [data-project-context][class],
      [data-project-hero][class] {
        display: contents;
      }

      [data-project-meta][class] {
        grid-column: 1;
        grid-row: 1;
        --meta-space: 10px;
        font-size: 0.8125rem;
      }

      main h1[class] {
        grid-column: 1;
        grid-row: 2;
        font-size: 3rem;
        line-height: 1.06;
        max-inline-size: 16ch;
      }

      [data-project-problem][class] {
        grid-column: 1;
        grid-row: 3;
        padding: 0;
        border: 0;
      }

      [data-project-problem] p[class] {
        font-size: 1.25rem;
        line-height: 1.45;
        color: var(--sys-text-muted);
      }

      [data-project-shot][class] {
        grid-column: 2;
        grid-row: 1 / 4;
        align-self: center;
        margin: 0;
      }

      [data-project-shot] img[class] {
        inline-size: 100%;
        block-size: auto;
        max-block-size: 510px;
        object-fit: contain;
      }
    `,
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const images = Array.from(document.images);
    for (const img of images) {
      img.loading = "eager";
      if (!img.complete) {
        await new Promise<void>((resolve, reject) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => reject(new Error("Project OG image failed to load.")), { once: true });
        });
      }
    }
  });
  const check = await page.evaluate(() => {
    const article = document.querySelector("main article");
    const metaItems = Array.from(article?.querySelectorAll("[data-project-meta] > span") ?? []);
    const heading = article?.querySelector("h1");
    const problem = article?.querySelector("[data-project-problem] p");
    const shot = article?.querySelector("[data-project-shot]");
    const img = shot?.querySelector("img");
    if (!article || metaItems.length === 0 || !heading || !problem || !shot || !img) {
      throw new Error("Missing project detail elements for OG capture.");
    }
    const metaRects = metaItems.map((item) => item.getBoundingClientRect());
    const firstTop = metaRects[0]?.top ?? 0;
    const metaSingleLine = metaRects.every((rect) => Math.abs(rect.top - firstTop) <= 4);
    const metaMaxHeight = Math.max(...metaRects.map((rect) => rect.height));
    const articleRect = article.getBoundingClientRect();
    const headingRect = heading.getBoundingClientRect();
    const problemRect = problem.getBoundingClientRect();
    const shotRect = shot.getBoundingClientRect();
    return {
      width: Math.round(articleRect.width),
      height: Math.round(articleRect.height),
      metaSingleLine,
      metaMaxHeight,
      headingRight: headingRect.right,
      problemRight: problemRect.right,
      problemBottom: problemRect.bottom,
      shotLeft: shotRect.left,
      shotRight: shotRect.right,
      shotTop: shotRect.top,
      shotBottom: shotRect.bottom,
      naturalWidth: img.naturalWidth,
    };
  });
  if (
    check.width !== 1200 ||
    check.height !== 630 ||
    !check.metaSingleLine ||
    check.metaMaxHeight > 28 ||
    check.naturalWidth <= 0 ||
    check.shotLeft < check.headingRight ||
    check.shotLeft < check.problemRight ||
    check.shotRight > 1200 ||
    check.shotTop < 0 ||
    check.shotBottom > 630 ||
    check.problemBottom > 630
  ) {
    throw new Error(`Project OG capture layout collapsed for ${slug}: ${JSON.stringify(check)}`);
  }
  mkdirSync(dirname(outPath), { recursive: true });
  await page.locator("main article").screenshot({ path: outPath, animations: "disabled" });
}

const browser = await chromium.launch();
try {
  const reducedMotion = "reduce";
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    colorScheme: "dark",
    reducedMotion,
    deviceScaleFactor: 1,
  });

  if (targetArg !== undefined && targetArg !== "--all") {
    if (slugFlag !== undefined && slugFlag !== "") {
      await captureProjectOg(page, baseArg, slugFlag, targetArg);
    } else {
      await captureHomeOg(page, baseArg, targetArg);
    }
  } else {
    await captureHomeOg(page, baseArg, "public/og.png");
    const slugs = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('[data-project-row] a[href^="/projects/"]'));
      return Array.from(
        new Set(
          links
            .map((link) => link.getAttribute("href") ?? "")
            .map((href) => href.replace(/^\/projects\//, "").replace(/\/$/, ""))
            .filter((value) => value !== ""),
        ),
      );
    });
    if (slugs.length === 0) throw new Error("No project detail routes found on / for OG capture.");
    for (const slug of slugs) {
      await captureProjectOg(page, baseArg, slug, `public/og/${slug}.png`);
    }
  }
} finally {
  await browser.close();
}
