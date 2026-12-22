import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";
import { fileURLToPath } from "node:url";
import { themeInitScript as theme } from "../shell/theme.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const target = join(root, "dist", "Renny-Matis-Portfolio.html");
const files = {};
const types = {
  pdf: "application/pdf",
  webp: "image/webp",
  png: "image/png",
  svg: "image/svg+xml",
  woff2: "font/woff2",
};

function uri(name) {
  const type = types[name.split(".").at(-1)];
  if (!type) throw Error("Unknown file type " + name);
  return "data:" + type + ";base64," + readFileSync(join(root, "public", name)).toString("base64");
}

const coverSizes = new Set(["cover-1920.webp", "cover-band-800.webp", "wash-1280.webp"]);
for (const dir of ["/projects/", "/projects/compact/", "/cover/", "/icons/", "/"]) {
  for (const name of readdirSync(join(root, "public", dir)).sort()) {
    if (dir === "/cover/" && !coverSizes.has(name)) continue;
    if (/\.(webp|svg|pdf|png)$/.test(name) && name !== "og.png") files[dir + name] = uri(dir + name);
  }
}

const rules = JSON.parse(readFileSync(join(root, "src/fonts.json"), "utf8"));
const fontClasses = rules
  .filter((s) => s.startsWith("."))
  .map((s) => s.slice(1, s.indexOf("{")))
  .join(" ");
const css = rules.join("").replace(/url\(([^)]+)\)/g, (_, file) => "url(" + uri("fonts/" + file) + ")");
const { output } = await build({ root, configFile: join(root, "vite.config.mjs"), configLoader: "native" });
const chunks = output.filter((o) => o.type === "chunk");
if (chunks.length !== 1 || output.some((o) => o.type === "asset" && !o.fileName.endsWith(".css")))
  throw Error("Unexpected external Vite output");
const js = chunks[0].code.replace(/<\/script/gi, "<\\/script");
const styles = output
  .filter((o) => o.type === "asset" && o.fileName.endsWith(".css"))
  .map((o) => o.source)
  .join("\n");
const html =
  '<!doctype html><html lang="en" class="' +
  fontClasses +
  '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Renny Matis</title><link rel="icon" href="' +
  files["/favicon.svg"] +
  '"><script>' +
  theme +
  "</script><style>" +
  css +
  styles +
  "</style></head><body><noscript>Please enable JavaScript to test the interactive portfolio.</noscript><script>window.__files=" +
  JSON.stringify(files) +
  ';window.__smaller={};for (const [name,data] of Object.entries(__files)){if(name.startsWith("/projects/compact/"))__smaller[__files[name.replace("/compact/","/")]]=data;if(name.endsWith(".pdf"))__files[name]=URL.createObjectURL(new Blob([Uint8Array.from(atob(data.split(",")[1]),v=>v.charCodeAt(0))],{type:"application/pdf"}))}</script><script>' +
  js +
  "</script></body></html>";
if (/github\.com\/RennyMatis2000\/Breakout-Bubble-(?:dev|public)\b/i.test(html))
  throw Error("private source in output");
mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(target, html);
process.stdout.write(`Built ${target} (${Buffer.byteLength(html)} bytes)\n`);
