import { chromium } from "@playwright/test";

const median = { aggregationMethod: "median-run" };

export function lighthouseConfig(settings) {
  return {
    ci: {
      collect: {
        startServerCommand: "node scripts/serve.ts",
        startServerReadyPattern: "Serving",
        url: ["http://127.0.0.1:4173/", "http://127.0.0.1:4173/about/", "http://127.0.0.1:4173/contact/"],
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
        },
      },
    },
  };
}

export default lighthouseConfig({});
