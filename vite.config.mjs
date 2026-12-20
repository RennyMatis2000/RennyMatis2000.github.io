import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, normalizePath } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));
const prefix = normalizePath(root);

const portable = {
  name: "portable-preview",
  enforce: "pre",
  transform(src, id) {
    if (!id.startsWith(prefix) || id.includes("/node_modules/") || !/\.tsx?$/.test(id)) return;
    if (id.endsWith("/content/projects.ts")) {
      src = src.replace(
        /url\(\s*"https:\/\/github\.com\/RennyMatis2000\/Breakout-Bubble[^"]*"\s*,?\s*\)/g,
        "undefined",
      );
      src = src.replace('src.replace("/projects/", "/projects/compact/")', "window.__smaller[src] || src");
    }
    if (id.includes("/features/")) {
      src = src
        .replaceAll("href={`/projects/${", "href={`#case/${")
        .replace(/(href=\{`#case\/\$\{[^}]+\})\/`\}/g, "$1`}")
        .replaceAll("href={`/#", "href={`#");
    }
    src = src.replace(
      /"(\/(?:projects\/[^"]+\.webp|cover\/[^"]+\.webp|icons\/[^"]+\.(?:svg|png)|Renny_Matis_Resume\.pdf))"/g,
      (match) => "window.__files[" + match + "]",
    );
    return { code: src, map: null };
  },
};

export default defineConfig({
  root,
  publicDir: false,
  mode: "production",
  logLevel: "error",
  plugins: [portable],
  css: { transformer: "postcss" },
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    write: false,
    cssCodeSplit: false,
    target: "es2022",
    modulePreload: false,
    rollupOptions: { input: path.join(root, "src/preview.tsx"), output: { format: "iife" } },
  },
});
