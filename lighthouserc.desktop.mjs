import { lighthouseConfig } from "./lighthouserc.mobile.mjs";

export default lighthouseConfig(
  { preset: "desktop" },
  { "categories:performance": ["error", { aggregationMethod: "median-run", minScore: 0.95 }] },
);
