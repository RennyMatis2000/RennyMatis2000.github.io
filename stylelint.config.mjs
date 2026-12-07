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

const config = {
  extends: ["stylelint-config-standard"],
  plugins: ["stylelint-high-performance-animation", keyframeRule],
  ignoreFiles: [".next/**", "out/**", "node_modules/**", ".cache/**"],
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  rules: {
    "color-no-hex": true,
    "plugin/no-low-performance-animation-properties": true,
    [keyframeRuleName]: true,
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
