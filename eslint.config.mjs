import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";
import eslintComments from "eslint-plugin-eslint-comments";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

const elements = [
  { type: "preview", pattern: "src", partialMatch: false },
  { type: "app", pattern: "app", partialMatch: false },
  { type: "features", pattern: "features/*", capture: ["feature"], partialMatch: false },
  { type: "shell", pattern: "shell", partialMatch: false },
  { type: "motion-engine", pattern: "motion/engine", partialMatch: false },
  { type: "motion-react", pattern: "motion/react", partialMatch: false },
  { type: "content", pattern: "content", partialMatch: false },
  { type: "ui", pattern: "ui", partialMatch: false },
  { type: "styles", pattern: "styles", partialMatch: false },
  { type: "scripts", pattern: "scripts", partialMatch: false },
  { type: "e2e", pattern: "e2e", partialMatch: false },
  { type: "unlisted", pattern: "*", partialMatch: false },
];

function entry(type, captured) {
  return { element: { type, fileInternalPath: "index.ts", ...(captured && { captured }) } };
}

const importPolicies = [
  { allow: { dependency: { relationship: { to: "internal" } } } },
  { allow: { to: { module: { origin: ["external", "core"] } } } },
  {
    from: { element: { type: "preview", fileInternalPath: "preview.tsx" } },
    allow: {
      to: [
        entry(["features", "content", "shell", "styles"]),
        { element: { type: "app", fileInternalPath: "page.tsx" } },
      ],
    },
  },
  {
    from: { element: { type: "scripts", fileInternalPath: "build-html.mjs" } },
    allow: { to: [{ element: { type: "shell", fileInternalPath: "theme.ts" } }] },
  },
  { from: { element: { type: "app" } }, allow: { to: entry(["features", "shell", "content", "styles"]) } },
  {
    from: { element: { type: "features" } },
    allow: { to: entry(["shell", "ui", "motion-engine", "motion-react", "content"]) },
  },
  { from: { element: { type: "shell" } }, allow: { to: entry(["ui", "motion-engine", "motion-react", "content"]) } },
  { from: { element: { type: "motion-react" } }, allow: { to: entry("motion-engine") } },
  {
    from: { element: { type: "scripts", fileInternalPath: "build-resume.ts" } },
    allow: { to: [entry("features", { feature: "resume" }), entry("content")] },
  },
  { from: { element: { type: "e2e" } }, allow: { to: entry("content") } },
  { from: { element: { type: "motion-engine" } }, disallow: { to: { module: { origin: ["external", "core"] } } } },
  {
    from: { element: { type: "motion-engine", fileInternalPath: "**/*.test.ts" } },
    allow: { to: { module: { origin: "external", source: ["vitest", "fast-check"] } } },
  },
];

const noTimers = "motion/ uses no timers: it follows scrolling once per animation frame.";
const timers = ["setTimeout", "setInterval"].map((name) => ({ name, message: noTimers }));
const clocks = ["Date", "performance"].map((name) => ({
  name,
  message: "motion/engine reads no time, from Date, performance or anywhere else.",
}));
const browserGlobals = [
  "window",
  "document",
  "navigator",
  "location",
  "history",
  "localStorage",
  "sessionStorage",
  "matchMedia",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "requestIdleCallback",
  "getComputedStyle",
  "ResizeObserver",
  "IntersectionObserver",
  "MutationObserver",
  "HTMLElement",
  "Element",
  "Node",
  "Event",
  "CustomEvent",
  "EventTarget",
  "KeyboardEvent",
  "PointerEvent",
  "WheelEvent",
  "TouchEvent",
  "fetch",
  "screen",
  "innerWidth",
  "innerHeight",
  "scrollX",
  "scrollY",
].map((name) => ({ name, message: "motion/engine is pure TypeScript: no DOM or browser globals." }));

const transitionEnd = "/^(?:transitionend|animationend)$/";

const transitionEndRules = [
  {
    selector: `CallExpression[callee.property.name=/^(?:add|remove)EventListener$/][arguments.0.value=${transitionEnd}]`,
    message: "Do not listen for transitionend or animationend; derive the end from the motion engine.",
  },
  {
    selector: "MemberExpression[property.name=/^on(?:transitionend|animationend)$/i]",
    message: "Do not listen for transitionend or animationend; derive the end from the motion engine.",
  },
  {
    selector: "JSXAttribute[name.name=/^on(?:TransitionEnd|AnimationEnd)(?:Capture)?$/]",
    message: "Do not listen for transitionend or animationend; derive the end from the motion engine.",
  },
];

const pureEngine = "motion/engine is pure TypeScript: no ambient declare, so no DOM or host API can be typed in.";
const ambientDeclarations = [
  "VariableDeclaration[declare=true]",
  "TSDeclareFunction[declare=true]",
  "TSModuleDeclaration[declare=true]",
  "ClassDeclaration[declare=true]",
  "TSEnumDeclaration[declare=true]",
].map((selector) => ({ selector, message: pureEngine }));

const hostAccess =
  "motion/engine is pure TypeScript: no Function, eval, globalThis, self or module-scope this, which reach the host.";
const hostGlobals = ["Function", "eval", "globalThis", "self"].map((name) => ({ name, message: hostAccess }));
const moduleThis = {
  selector:
    "ThisExpression:not(FunctionDeclaration ThisExpression, FunctionExpression ThisExpression, ClassBody ThisExpression)",
  message: hostAccess,
};

const sourceFolderImport = String.raw`^(?:\.\./|\./[^/]*/|\./[^/.]+$)`;
const rootConfigOnly = "Root config files may import packages and other root files, never a source folder.";
const sourceFolderPattern = sourceFolderImport.replaceAll("/", String.raw`\/`);
const dynamicRootImports = [
  `ImportExpression > Literal[value=/${sourceFolderPattern}/]`,
  `ImportExpression > TemplateLiteral[expressions.length=0] > TemplateElement[value.cooked=/${sourceFolderPattern}/]`,
].map((selector) => ({ selector, message: rootConfigOnly }));

const noCss =
  "The resume build compiles ui/, content/ and features/resume/ with tsc, which cannot load CSS; let the caller style it.";
const cssImportExpression = {
  selector: String.raw`ImportExpression[source.value=/\.css(\?.*)?$/]`,
  message: noCss,
};

export default defineConfig(
  {
    ignores: [
      "docs/**",
      ".next/**",
      "out/**",
      "node_modules/**",
      ".cache/**",
      "next-env.d.ts",
      ".lighthouseci/**",
      "test-results/**",
      "playwright-report/**",
      "content/fixtures/**",
    ],
  },
  ...nextVitals,
  ...nextTypescript,
  {
    files: ["**/*.{ts,tsx,mts}"],
    extends: [tseslint.configs.strict],
  },
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { boundaries, "eslint-comments": eslintComments },
    settings: {
      "boundaries/elements": elements,
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkAllOrigins: true,
          checkUnknownLocals: true,
          policies: importPolicies,
        },
      ],
      "eslint-comments/require-description": ["error", { ignore: ["eslint-enable"] }],
      "eslint-comments/no-unlimited-disable": "error",
      "no-console": "error",
      "no-restricted-syntax": ["error", ...transitionEndRules],
    },
  },
  {
    files: ["**/*.{ts,tsx,mts}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  },
  {
    files: ["motion/**"],
    rules: {
      "no-restricted-globals": ["error", ...timers],
      "no-restricted-properties": [
        "error",
        { property: "setTimeout", message: noTimers },
        { property: "setInterval", message: noTimers },
      ],
    },
  },
  {
    files: ["motion/engine/**"],
    rules: {
      "no-restricted-globals": ["error", ...timers, ...clocks, ...browserGlobals, ...hostGlobals],
      "no-restricted-syntax": ["error", ...transitionEndRules, ...ambientDeclarations, moduleThis],
      "no-new-func": "error",
      "no-implied-eval": "error",
    },
  },
  {
    files: ["ui/**", "content/**", "features/resume/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ regex: String.raw`\.css(?:\?.*)?$`, message: noCss }] }],
      "no-restricted-syntax": ["error", ...transitionEndRules, cssImportExpression],
    },
  },
  {
    files: ["*.{ts,mts,cts,js,mjs,cjs}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ regex: sourceFolderImport, message: rootConfigOnly }] }],
      "no-restricted-syntax": ["error", ...transitionEndRules, ...dynamicRootImports],
    },
  },
);
