import stylelint from "stylelint";

const animatable = "transform|opacity";
const time = String.raw`-?(?:\d+|\d*\.\d+)m?s`;
const easing = [
  "linear",
  "ease",
  "ease-in",
  "ease-out",
  "ease-in-out",
  "step-start",
  "step-end",
  String.raw`steps\([^()]*\)`,
  String.raw`cubic-bezier\([^()]*\)`,
  String.raw`linear\([^()]*\)`,
].join("|");
const behaviour = "allow-discrete|normal";
const other = `(?:${time}|${easing}|${behaviour})`;
const item = String.raw`(?:${other}\s+)*(?:${animatable})(?:\s+${other})*`;
const list = `(?:${animatable})(?:\\s*,\\s*(?:${animatable}))*`;

const transitionValue = new RegExp(String.raw`^(?:none|${item}(?:\s*,\s*${item})*)$`, "i");
const propertyList = new RegExp(`^(?:none|${list})$`, "i");

const animationOnly = "Animate only transform and opacity.";
const keyframeRuleName = "portfolio/keyframes-animate-transform-opacity-only";
const animatableProperty = new RegExp(`^(?:${animatable})$`, "i");

const maxMotionDurationMs = 400;
const durationRuleName = "portfolio/max-motion-duration";
const shorthandDurationProp = /^(?:transition|animation)$/i;
const explicitDurationProp = /^(?:transition-duration|animation-duration|--(?:[\w-]+-)?duration)$/i;
const durationLiteral = /(?<![\w.-])([+-]?(?:\d+(?:\.\d+)?|\.\d+))(ms|s)(?![\w-])/gi;

function splitTopLevelCommas(value) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === "(") depth += 1;
    else if (char === ")" && depth > 0) depth -= 1;
    else if (char === "," && depth === 0) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts;
}

function durationValuesMs(prop, value) {
  const cleaned = value.replaceAll(/\/\*[\s\S]*?\*\//g, " ");
  if (shorthandDurationProp.test(prop)) {
    const found = [];
    for (const part of splitTopLevelCommas(cleaned)) {
      const match = new RegExp(durationLiteral.source, "i").exec(part);
      if (match === null) continue;
      const num = Number.parseFloat(match[1] ?? "0");
      const unit = (match[2] ?? "ms").toLowerCase();
      found.push({ raw: match[0], ms: unit === "s" ? num * 1000 : num });
    }
    return found;
  }
  const found = [];
  for (const match of cleaned.matchAll(durationLiteral)) {
    const num = Number.parseFloat(match[1] ?? "0");
    const unit = (match[2] ?? "ms").toLowerCase();
    found.push({ raw: match[0], ms: unit === "s" ? num * 1000 : num });
  }
  return found;
}

const keyframeRule = stylelint.createPlugin(keyframeRuleName, (primary) => (root, result) => {
  if (primary !== true) return;
  root.walkAtRules(/^(?:-\w+-)?keyframes$/i, (atRule) => {
    atRule.walkDecls((declaration) => {
      if (animatableProperty.test(declaration.prop)) return;
      stylelint.utils.report({
        message: `Unexpected animated property "${declaration.prop}" in @keyframes. ${animationOnly}`,
        node: declaration,
        result,
        ruleName: keyframeRuleName,
      });
    });
  });
});

const maxDurationRule = stylelint.createPlugin(durationRuleName, (primary) => (root, result) => {
  if (primary !== true) return;
  root.walkDecls((declaration) => {
    const prop = declaration.prop.trim();
    if (!shorthandDurationProp.test(prop) && !explicitDurationProp.test(prop)) return;
    for (const { raw, ms } of durationValuesMs(prop, declaration.value)) {
      if (ms <= maxMotionDurationMs) continue;
      stylelint.utils.report({
        message: `Unexpected motion duration "${raw}" (${ms}ms) on "${prop}". Motion durations must be <= ${maxMotionDurationMs}ms.`,
        node: declaration,
        result,
        ruleName: durationRuleName,
      });
    }
  });
});

const config = {
  extends: ["stylelint-config-standard"],
  plugins: ["stylelint-high-performance-animation", keyframeRule, maxDurationRule],
  ignoreFiles: ["docs/**", ".next/**", "out/**", "node_modules/**", ".cache/**"],
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  rules: {
    "color-no-hex": true,
    "plugin/no-low-performance-animation-properties": true,
    [keyframeRuleName]: true,
    [durationRuleName]: true,
    "declaration-property-value-allowed-list": {
      transition: [transitionValue],
      "transition-property": [propertyList],
      "will-change": [propertyList],
    },
  },
  overrides: [
    {
      files: ["styles/tokens.css"],
      rules: { "color-no-hex": null },
    },
  ],
};

export default config;
