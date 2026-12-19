import { chromium } from "@playwright/test";

const median = { aggregationMethod: "median-run" };
const port = 4174;

export function lighthouseConfig(settings, extraAssertions = {}) {
  return {
    ci: {
      collect: {
        startServerCommand: `node scripts/serve.ts out ${port}`,
        startServerReadyPattern: "Serving",
        url: [`http://127.0.0.1:${port}/`],
        numberOfRuns: 3,
        chromePath: process.env.CHROME_PATH ?? chromium.executablePath(),
        settings: { ...settings, chromeFlags: process.env.CI ? "--headless=new --no-sandbox" : "--headless=new" },
      },
      assert: {
        assertions: {
          "largest-contentful-paint": ["error", { ...median, maxNumericValue: 2500 }],
          "cumulative-layout-shift": ["error", { ...median, maxNumericValue: 0.1 }],
          "total-blocking-time": ["error", { ...median, maxNumericValue: 200 }],
          "categories:accessibility": ["error", { ...median, minScore: 1 }],
          "resource-summary:script:size": ["error", { ...median, maxNumericValue: 150086 }],
          ...extraAssertions,
        },
      },
    },
  };
}

export default lighthouseConfig({}, { "largest-contentful-paint": ["error", { ...median, maxNumericValue: 4000 }] });
