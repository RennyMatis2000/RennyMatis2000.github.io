import { mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resumeHref } from "../content";
import { ResumeDocument, resumeTitle } from "../features/resume";

function assembleHtml(styles: string, body: string): string {
  const title = renderToStaticMarkup(createElement("title", null, resumeTitle));
  return `<!doctype html>
<html lang="en-AU">
  <head>
    <meta charset="utf-8">
    ${title}
    <style>${styles}</style>
  </head>
  <body>${body}</body>
</html>`;
}

async function printPdf(html: string, path: string): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.emulateMedia({ media: "print" });
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.pdf({ path, format: "A4", preferCSSPageSize: true, tagged: true });
  } finally {
    await browser.close();
  }
}

async function buildResume(): Promise<void> {
  const styles = await Promise.all(
    ["styles/tokens.css", "features/resume/resume.css"].map((path) => readFile(path, "utf8")),
  );
  const variant = process.argv.find((arg) => arg.startsWith("--variant="))?.slice("--variant=".length) ?? "software";
  if (variant !== "software" && variant !== "data" && variant !== "systems") {
    throw new Error("Choose --variant=software, --variant=data or --variant=systems");
  }
  const body = renderToStaticMarkup(createElement(ResumeDocument, { variant }));
  const html = assembleHtml(styles.join("\n"), body);
  if (process.argv.includes("--html")) {
    process.stdout.write(html);
    return;
  }
  const scratch = await mkdtemp(".cache/resume/print-");
  try {
    const pdf = join(scratch, "resume.pdf");
    await printPdf(html, pdf);
    if (variant === "software") {
      await rename(pdf, `public${resumeHref}`);
    } else {
      await mkdir("dist/resumes", { recursive: true });
      await rename(pdf, `dist/resumes/Renny_Matis_${variant}_Resume.pdf`);
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

buildResume().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
