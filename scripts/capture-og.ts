import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
  const reducedMotion = "reduce";
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    colorScheme: "dark",
    reducedMotion,
    deviceScaleFactor: 1,
  });
  const response = await page.goto(new URL("/", process.argv[2] ?? "http://127.0.0.1:4173").href);
  if (!response?.ok()) throw new Error("The built Projects page could not be loaded.");

  await page.addStyleTag({
    content: `
      :root[class~="js"] [data-fit-panel] {
        display: grid;
        align-items: center;
        width: 100vw;
        height: 100vh;
        padding: 0 96px;
        border: 0;
        font-size: 1.5rem;
      }

      :root[class~="js"] [data-fit-region] {
        gap: 20px;
      }

      :root[class~="js"] [data-fit-region] > :first-child {
        position: static;
        block-size: auto;
        padding: 0;
        border: 0;
        background: none;
        backdrop-filter: none;
      }

      :root[class~="js"] [data-fit-region] > :first-child > p {
        font-size: 6rem;
        line-height: 1;
      }

      :root[class~="js"] [data-fit-panel] :is(button, nav, [data-project-slider]) {
        display: none;
      }

      :root[class~="js"] [data-fit-region] > :nth-child(2) p:first-child {
        font-size: 2.25rem;
        line-height: 1.25;
      }

      :root[class~="js"] [data-fit-region] > :nth-child(2) p:nth-child(2) {
        display: none;
      }

      :root[class~="js"] [data-fit-region] > :nth-child(2) p:nth-child(3) {
        font-size: 1.25rem;
      }
    `,
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.getByRole("banner").screenshot({ path: "public/og.png", animations: "disabled" });
} finally {
  await browser.close();
}
