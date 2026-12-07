import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import {
  checkBuilt,
  checkClean,
  githubRepositoryPrefix,
  linkedinProfile,
  publicContactEmail,
  scanFile,
  scanLockfile,
  scanMessage,
  scanText,
} from "./check-clean.ts";

const project = fileURLToPath(new URL("..", import.meta.url));

const roots: string[] = [];

function folder(files: Readonly<Record<string, string | Buffer>>, git = true): string {
  const root = mkdtempSync(join(tmpdir(), "check-clean-"));
  roots.push(root);
  if (git) execFileSync("git", ["init", "--quiet"], { cwd: root });
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const at = "@";
const backslash = "\\";
const contact = publicContactEmail;
const mobile = ["0412", "345", "678"];
const joined = mobile.join("");
const international = ["61", "412", "345", "678"];
const char = (code: number) => String.fromCodePoint(code);
const unsplit = (text: string) => text.replaceAll("|", "");
const fullwidth = (text: string) => [...text].map((digit) => char(0xff10 + Number(digit))).join("");

const phones: readonly string[] = [
  `Call me on ${mobile.join(" ")}.`,
  mobile.join(char(0xa0)),
  mobile.join("&nbsp;"),
  mobile.join(char(0x2013)),
  mobile.join(char(0x2014)),
  ["(02)", "9876", "5432"].join(" "),
  joined,
  ["(0412)", "345", "678"].join(" "),
  international.join(" "),
  `+${international.join(" ")}`,
  `00${international.join(" ")}`,
  `(+61) ${international.slice(1).join(" ")}`,
  `?phone=${joined}`,
  `data-phone="${mobile.join(" ")}"`,
  `mobile-${mobile.join(" ")}`,
  ["1300", "123", "456"].join(" "),
  ["1800", "123", "456"].join(" "),
  ["07700", "900123"].join(" "),
  `${["555", "123", "4567"].join("-")}.`,
  `export const t = "tel://${joined}";`,
  `https://wa.me/${international.join("")}`,
  `https://t.me/+${international.join("")}`,
  `"Ring me:${backslash}n${mobile.join(" ")}"`,
  `\`Mobile${backslash}t${mobile.join(" ")}\``,
  `_${mobile.join(" ")}_`,
  `Mobile${joined}`,
  `Call ${mobile.join("&shy;")}`,
  `Call ${mobile.join("&#8203;")}`,
  `Call ${mobile.join(char(0xad))}`,
  `Call ${mobile.join(char(0x200b))}`,
  `Call ${mobile.join(char(0x2060))}`,
  `Office ${["3123", "4567"].join(" ")} (Brisbane)`,
  `Mobile ${["412", "345", "678"].join(" ")}`,
  ["555", "123", "4567"].join(""),
  mobile.join("%20"),
  `${backslash}u0030${joined.slice(1)}`,
  `content: "${[...joined].map((digit) => `${backslash}3${digit} `).join("")}";`,
  fullwidth(joined),
  `${mobile.join(" ")} / ${["0413", "456", "789"].join(" ")}`,
  ["412", "345", "678"].join("."),
  `<p>${mobile[0] ?? ""}<!-- --> <!-- -->${mobile.slice(1).join(" ")}</p>`,
  `MyMobileNumberIs${joined}`,
  ["1", "555", "123", "4567"].join("."),
  `+1.555.${["123", "4567"].join("")}`,
  ...[0x00b7, 0x2022, 0x2027, 0x2219, 0x30fb].map((code) => mobile.join(char(code))),
  mobile.join(` ${char(0xb7)} `),
  mobile.join("_"),
  mobile.join(char(0x2212)),
  mobile.join("&minus;"),
  ...[0x22c5, 0x2e31, 0x2e33, 0x25cf, 0x2043, 0x2e3a, 0x30fc, 0x058a, 0x2e17, 0x301c, 0x2800].map((code) =>
    mobile.join(char(code)),
  ),
  ...[0x034f, 0xfe00, 0x17b4].map((code) => `Call ${mobile.join(char(code))}`),
  ["2012", "3456"].join(" "),
  `https://www.linkedin.com/in/someone-${["412", "345", "678"].join("")}/`,
  `https://github.com/someone/x/runs/${joined}`,
  `${githubRepositoryPrefix.slice(0, -1)}.evil.org/${joined}`,
];

const githubLinks: readonly string[] = [
  `See [GitHub](${githubRepositoryPrefix})(${mobile[0] ?? ""}) ${mobile.slice(1).join(" ")}.`,
  `See [my GitHub](${githubRepositoryPrefix})${mobile.join(char(0x2014))} for more.`,
  `See [my GitHub](${githubRepositoryPrefix}),${mobile.join("-")} for more.`,
  `<a href="${githubRepositoryPrefix}">x</a>${mobile.join(" ")}`,
];

const emails: readonly string[] = [
  ["referee", "example.org"].join("&#64;"),
  ["referee", "example.org"].join("&#x40;"),
  ["referee", "example.org"].join("&commat;"),
  `mailto:${["referee", "example.org"].join("%40")}`,
  ["referee", "example.org"].join(char(0xff20)),
  ["sam", "[at]", "example", "[dot]", "org"].join(" "),
  ["sam", "(at)", "example", "(dot)", "org"].join(""),
  ["sam", "{AT}", "example.org"].join(" "),
  `content: "referee${backslash}40 example.org";`,
  `content: "referee${backslash}000040example.org";`,
  ["jos\u00e9", "example.org"].join(at),
  ["jose\u0301", "example.org"].join(at),
  ["lena", "m\u00fcnchen.de"].join(at),
  [`refe${char(0xad)}ree`, "example.org"].join(at),
  ["sam", "at", "example", "dot", "org"].join(" "),
  ["Write to sam", "AT", "example", "Dot", "co", "DOT", "uk"].join(" "),
  ["sam", "at", "mail.example", "dot", "org"].join("\n  "),
  ["or referee", "example.org"].join(` ${at} `),
  ["referee", "example.org"].join(`${at} `),
  ["referee", "example.org"].join(` ${at}`),
  `Write to sam${at}example dot org`,
  ...[
    ["[at]", "dot"],
    ["(at)", "dot"],
    ["at", "[dot]"],
    ["at", "(dot)"],
    [at, "."],
    ["{at}", "{dot}"],
  ].map(([atForm = "", dotForm = ""]) => ["Write to sam", atForm, "example", dotForm, "org"].join(" ")),
  `Write to sam${at}example. org`,
  `Write to sam${at}example .org`,
  `${["sam.lee", "gmail.com"].join(at)}1`,
];

const cleanLines: readonly string[] = [
  `export const email = "${contact.toUpperCase()}";`,
  `<a href="mailto:${contact.replace(at, "%40")}">${contact.replace(at, "&#64;")}</a>`,
  contact.replace(at, " [at] ").replace(".", " [dot] "),
  `content: "${contact.replace(at, `${backslash}40 `)}";`,
  "Built 2026-11-29 00:16:26 on 30/11/2026, or 11/29/2026, with v16.4.6, 19.3.1 and 4.14.1.",
  '"version": "1.0.30001829", "devtools-protocol": "0.0.1727723", "chromium-bidi": "157.0.8090-0",',
  '"npm:typescript@>=7.1.0-dev.20261009.1 || >=7.1.0-beta", "^18.2.0 || 19.0.0-rc-de68d2f4-20241204"',
  "Viewports 1440x900 and 390x844; script 136,442 bytes, budget 150,086.",
  '"largest-contentful-paint": ["error", { ...median, maxNumericValue: 2500 }],',
  '"total-blocking-time": ["error", { ...median, maxNumericValue: 200 }],',
  '"resource-summary:script:size": ["error", { ...median, maxNumericValue: 150086 }],',
  '"integrity": "sha512-nFR0zLpU2YCaRxwoCJvL6UvCH2JFyFVIvwTLsIf21AuHlMskA1hhTdk+LlYJtOlYt9v6dvszD2BGRqBL+iQK9Q=="',
  `<script src="/x.js" integrity="sha384-${"a1B2".repeat(16)}"></script>`,
  `Served at 127.0.0.1:4173 from commit 28115fecb376, ${"9a1".repeat(13)}f.`,
  `chunks/${"0d3f8a9b".repeat(2)}.js and build id ${"x8Q_k2Lm".repeat(3)}`,
  "C:\\Users\\fixture\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1255\\chrome-headless-shell-win64",
  contact.replace(at, " at ").replace(".", " dot "),
  contact.replace(at, ` ${at} `),
  "I studied at uq.edu.au and wrote code at github.com/example.",
  "The pager switches at halfway. The wipe follows.",
  contact.replace(at, " (at) ").replace(".", " dot "),
  contact.replace(at, " at ").replace(".", " {dot} "),
  contact.replace(at, `${at} `).replace(".", ". "),
  ...["https://www.", "https://", "www.", ""].map((prefix) => `${prefix}${linkedinProfile}/`),
  linkedinProfile,
  unsplit(`source: "${githubRepositoryPrefix}capstone/actions/runs/1987|6543210"`),
  unsplit(`${githubRepositoryPrefix}capstone/actions/runs/1987|6543210/job/5678|9012345`),
  "QUT, Bachelor of IT, 2021 \u2013 2024",
  unsplit("2019-20|24 and 2021\u20132|024"),
  unsplit("Copyright (c) 2019-20|24 GitHub, Inc."),
  unsplit("<tr><td>2021</td><td>20|24</td></tr>"),
  unsplit("<p>2021<!-- --> \u2013 <!-- -->20|24</p>"),
];

const call = `Call ${mobile.join(" ")}`;

function utf32le(text: string): Buffer {
  const bytes = Buffer.alloc([...text].length * 4);
  [...text].forEach((letter, index) => bytes.writeUInt32LE(letter.codePointAt(0) ?? 0, index * 4));
  return bytes;
}

describe("check-clean", () => {
  test.each(phones)("fails on the phone number in %j, naming its rule", (line) => {
    expect(scanText("content/extra.ts", line)).toEqual([
      expect.stringMatching(/^clean\/phone: content\/extra\.ts:1: /),
    ]);
  });

  test.each(githubLinks)("fails a phone number just past an owner URL in %j", (line) => {
    expect(scanText("README.md", line)).toEqual([expect.stringMatching(/^clean\/phone: README\.md:1: /)]);
  });

  test.each(emails)("fails on the second address in %j, naming its rule", (line) => {
    expect(scanText("content/extra.ts", line)).toEqual([
      expect.stringMatching(/^clean\/email: content\/extra\.ts:1: /),
    ]);
  });

  test.each(cleanLines)("passes %j", (line) => {
    expect(scanText("content/profile.ts", line)).toEqual([]);
  });

  test("passes the clean lines read as one file", () => {
    expect(scanText("content/profile.ts", cleanLines.join("\n"))).toEqual([]);
  });

  test("fails a number that Prettier wraps across JSX lines, naming the line it starts on", () => {
    const tsx = [
      "export function Contact() {",
      "  return (",
      "    <p>",
      `      call me on ${mobile.slice(0, 2).join(" ")}`,
      `      ${mobile[2] ?? ""} or use the link`,
      "    </p>",
      "  );",
      "}",
    ].join("\n");
    expect(scanText("app/contact/page.tsx", tsx)).toEqual([
      expect.stringMatching(/^clean\/phone: app\/contact\/page\.tsx:4: /),
    ]);
  });

  test("fails an address split by a line continuation", () => {
    expect(scanText("a.ts", `"referee${backslash}\n${at}example.org"`)).toEqual([
      expect.stringMatching(/^clean\/email: a\.ts:1: /),
    ]);
  });

  test("fails a phone number in a listed file, naming its rule and line", () => {
    const problems = checkClean(folder({ "content/a.ts": `export const a = 1;\nexport const p = "${call}";\n` }));
    expect(problems).toEqual([expect.stringMatching(/^clean\/phone: content\/a\.ts:2: /)]);
  });

  test.each([
    ["UTF-16LE with a BOM", "notes.txt", Buffer.from(`\ufeff${call}`, "utf16le")],
    ["UTF-16LE without a BOM", "notes.txt", Buffer.from(call, "utf16le")],
    ["UTF-16BE without a BOM", "notes.txt", Buffer.from(call, "utf16le").swap16()],
    ["UTF-32LE with a BOM", "notes.txt", utf32le(`\ufeff${call}`)],
    ["UTF-32LE without a BOM", "notes.txt", utf32le(call)],
    ["UTF-8 with one NUL", "content/a.ts", Buffer.from(`export const a = "\0${call}";`)],
    ["a vCard ending in NUL", "card.vcf", Buffer.from(`BEGIN:VCARD\nTEL:${joined}\nEND:VCARD\n\0`)],
    ["invalid UTF-8", "notes.md", Buffer.from([0x43, 0x61, 0x6c, 0x6c, 0x20, 0xc3, 0x28])],
    ["a PNG magic in a text file", "notes.txt", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])],
  ])("fails %s, naming its rule", (_name, file, bytes) => {
    expect(scanFile(file, bytes)).toEqual([expect.stringMatching(new RegExp(`^clean/encoding: ${file}: `))]);
  });

  test("scans a text file that starts with a binary magic as text", () => {
    expect(scanFile("notes.txt", Buffer.from(`RIFF${call}`))).toEqual([
      expect.stringMatching(/^clean\/phone: notes\.txt:1: /),
    ]);
  });

  test("skips only the allowlisted binary types", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48]);
    const font = Buffer.from([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00]);
    expect(checkClean(folder({ "public/mark.png": png, "public/font.WOFF2": font }))).toEqual([]);
    expect(scanFile("public/font.bin", font)).toEqual([expect.stringMatching(/^clean\/encoding: /)]);
  });
});

const githubPath = unsplit(
  "M12 .2|97c-6.|63 0-1|2 5.37|3-12 1|2 0 5.|303 3.|438 9.|8 8.20|5 11.3|85.6.1|13.82-|.258.8|" +
    "2-.577| 0-.28|5-.01-|1.04-.|015-2.|04-3.3|38.724|-4.042|-1.61-|4.042-|1.61C4|.422 1|8.07 3|" +
    ".633 1|7.7 3.|633 17|.7c-1.|087-.7|44.084|-.729.|084-.7|29 1.2|05.084| 1.838| 1.236| 1.838|" +
    " 1.236| 1.07 |1.835 |2.809 |1.305 |3.495.|998.10|8-.776|.417-1|.305.7|6-1.60|5-2.66|5-.3-5|" +
    ".466-1|.332-5|.466-5|.93 0-|1.31.4|65-2.3|8 1.23|5-3.22|-.135-|.303-.|54-1.5|23.105|-3.176|" +
    " 0 0 1|.005-.|322 3.|3 1.23|.96-.2|67 1.9|8-.399| 3-.40|5 1.02|.006 2|.04.13|8 3 .4|05 2.2|" +
    "8-1.55|2 3.28|5-1.23| 3.285|-1.23.|645 1.|653.24| 2.873|.12 3.|176.76|5.84 1|.23 1.|91 1.2|" +
    "3 3.22| 0 4.6|1-2.80|5 5.62|5-5.47|5 5.92|.42.36|.81 1.|096.81| 2.22 |0 1.60|6-.015| 2.896|" +
    "-.015 |3.286 |0 .315|.21.69|.825.5|7C20.5|65 22.|092 24| 17.59|2 24 1|2.297c|0-6.62|7-5.37|" +
    "3-12-1|2-12|",
);
const githubMark = (fill: string) =>
  `<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><title>GitHub</title><path fill="${fill}" d="${githubPath}"/></svg>`;
const spacedPath = unsplit("M12 .2|97c-6.|63 0-1|2 5.37|3-12 1|2 0 5.3|03 3.4|38 9.8 8.2|05 11.3|85");
const wideBox = unsplit("0 0 12|00 630");

describe("check-clean on SVG geometry", () => {
  test("every public mark referenced by the icon component exists and passes the scan", () => {
    const icons = readFileSync(join(project, "ui/icons.tsx"), "utf8");
    const paths = icons.match(/(?<=["'])\/[^"']+(?=["'])/gu) ?? [];
    expect(paths).toHaveLength(2);
    for (const path of paths) expect(scanFile(path, readFileSync(join(project, "public", path)))).toEqual([]);
  });

  test.each([
    ["public/icons/github-black.svg", githubMark("#000")],
    ["public/icons/github-white.svg", githubMark("#fff")],
    ["public/favicon.svg", `<svg viewBox='${wideBox}'><g transform="matrix(1 0 0 1 ${wideBox})"/></svg>`],
    [
      "public/mark.svg",
      `<svg viewBox="${wideBox}"><g transform="translate(${wideBox.replaceAll(" ", ",")}) rotate(-4.5e1) scale(1.5)"><polyline points="${wideBox}"/></g></svg>`,
    ],
    [
      "ui/icons.tsx",
      `export const Mail = () => (\n  <svg viewBox="${wideBox}" aria-hidden>\n    <path d="${spacedPath}" />\n  </svg>\n);`,
    ],
    ["ui/icons.jsx", `<svg viewBox={"${wideBox}"}><path d={\`${spacedPath}\`} /><polyline points='${wideBox}'/></svg>`],
    ["out/index.html", `<p>hi</p>${githubMark("#000")}`],
    ["out/index.txt", `1:["$","svg",null,{"viewBox":"${wideBox}","children":["$","path",null,{"d":"${spacedPath}"}]}]`],
  ])("passes the coordinates in %s", (file, text) => {
    expect(scanText(file, text)).toEqual([]);
  });

  test.each([
    ["a.svg", `<svg viewBox="0 0 24 24"><text x="1">${mobile.join(" ")}</text></svg>`],
    ["a.svg", `<svg viewBox="0 0 24 24"><title>${mobile.join(" ")}</title></svg>`],
    ["a.svg", `<svg viewBox="0 0 24 24"><desc>${joined}</desc></svg>`],
    ["ui/a.tsx", `<svg aria-label="${mobile.join(" ")}" viewBox="0 0 24 24" />`],
    ["ui/a.tsx", `<svg data-phone="${joined}"><path d="M0 0" /></svg>`],
    ["content/a.ts", `export const d = 'd="${mobile.join(" ")}"';`],
    ["ui/a.tsx", `<path d="${mobile.join(" ")}" />`],
    ["out/a.txt", `1:["$","path",null,{"d":"${mobile.join(" ")}"}]`],
  ])("still fails a phone number the page shows, or geometry outside an <svg>, in %s", (file, text) => {
    expect(scanText(file, text)).toEqual([expect.stringMatching(/^clean\/phone: /)]);
  });

  const spaced = mobile.join(" ");
  const trick = `<svg><!-- d="--><text x='0' y='16'>${spaced}</text><!--" --></svg>`;
  const quote = '\\"';

  test.each([
    ["public/card.svg", trick],
    ["public/card.html", `<!doctype html>${trick}`],
    ["public/humans.txt", `Team: ["$","svg",{"d":"Please ring ${spaced}"}]`],
    [
      "out/index.html",
      `<script>self.__next_f.push([1,"[${quote}$${quote},${quote}svg${quote},{${quote}d${quote}:${quote}ring ${spaced}${quote}}]"])</script>`,
    ],
    ["ui/a.tsx", `<svg viewBox="0 0 10 10"><Label transform="Ring ${spaced}" /></svg>`],
    ["ui/a.tsx", `<svg viewBox="0 0 10 10"><Label transform="Call ${spaced}" /></svg>`],
    ["a.svg", `<svg><path d="${spaced}" /></svg>`],
    ["a.svg", `<svg><path d="L ${spaced}" /></svg>`],
    ["a.svg", `<svg viewBox="Call ${spaced}"><path d="M0 0" /></svg>`],
    ["a.svg", `<svg><polyline points="a ${spaced}" /></svg>`],
    ["a.svg", `<svg><g transform="scale(2) ${spaced}" /></svg>`],
    ["a.svg", `<svg><g transform="translate(1, Call ${spaced})" /></svg>`],
    ["ui/a.tsx", `<svg viewBox="0 0 10 10"><text>{((d = "${spaced}") => d)()}</text></svg>`],
    ["a.svg", `<svg><text x="0" y="15"> d="${spaced}"</text></svg>`],
    ["a.svg", `<svg><text title="x d='${spaced}'">x</text></svg>`],
    ["a.svg", `<svg><path d="M0 0" transform="rotate(${spaced}) ring" /></svg>`],
  ])("fails a comment, text or non-coordinate value that only looks like geometry, in %s", (file, text) => {
    expect(scanText(file, text)).toEqual([expect.stringMatching(/^clean\/phone: /)]);
  });
});

describe("check-clean on CSS colours", () => {
  const scrim = unsplit("--sys-scrim: rgb(18 22| 31 / 60%); --accent: oklch(62.8% 0.2|58 29.23deg);");
  const more = unsplit(
    "--more: hsl(210 40% 98% / 0.5) hwb(120 30% 20%) lab(52.2345% 40.16|45 59.99|71) color(display-p3 1 0.5 0.2|5)",
  );

  test.each([
    ["styles/tokens.css", `:root { ${scrim} ${more} }`],
    ["app/page.tsx", `<style>{\`:root { ${scrim} }\`}</style>`],
    ["out/index.html", `<div style="${more}">x</div>`],
    ["out/_next/static/chunks/a.css", `.a{color:${unsplit("rgb(18 22| 31/60%)")}}.b:hover{${more}}`],
    ["public/mark.svg", `<svg><style>.a { fill: ${unsplit("rgb(18 22| 31 / 60%)")}; }</style></svg>`],
  ])("passes colour function arguments in %s", (file, text) => {
    expect(scanText(file, text)).toEqual([]);
  });

  test("still scans a CSS content string and colours outside CSS", () => {
    expect(scanText("styles/a.css", `.a::after { content: "${mobile.join(" ")}"; }`)).toEqual([
      expect.stringMatching(/^clean\/phone: /),
    ]);
    expect(scanText("content/a.ts", `export const c = "rgb(${mobile.join(" ")})";`)).toEqual([
      expect.stringMatching(/^clean\/phone: /),
    ]);
  });

  const spaced = mobile.join(" ");
  const tick = "`";

  test.each([
    ["styles/a.module.css", `.a::before {\n  content: "rgb(";\n}\n\n.b::after {\n  content: "Call ${spaced}";\n}\n`],
    ["styles/a.module.css", `.b::after {\n  content: "Visit the lab (${spaced})";\n}\n`],
    ["app/x.tsx", `<style>{${tick}.a::before{content:"rgb("}.b::after{content:"Call ${spaced}"}${tick}}</style>`],
    ["public/x.svg", `<svg><style>text::before{content:"lab("}</style><text>${spaced}</text></svg>`],
    ["styles/a.css", `.a { color: rgb (${spaced}); }`],
    ["styles/a.css", `.a { color: rgb(0 0 0; content: "${spaced})"; }`],
    ["styles/a.css", `/* color: rgb(${spaced}) */`],
    ["styles/a.css", `.a { color: xrgb(${spaced}); }`],
    ["styles/a.css", `.a { color: rgb("${spaced}"); }`],
    ["app/page.tsx", `<div style={{ color: "rgb(${spaced})" }} />`],
  ])("fails a colour outside a declaration value, or inside a string or comment, in %s", (file, text) => {
    expect(scanText(file, text)).toEqual([expect.stringMatching(/^clean\/phone: /)]);
  });
});

describe("check-clean on a font unicode-range", () => {
  const face =
    '@font-face{font-family:Inter;src:url(/a.woff2) format("woff2");unicode-range:U+0000-00FF,U+2010-2015,U+2212}';

  test.each([
    ["out/_next/static/chunks/font.css", face],
    ["styles/fonts.css", "@font-face {\n  unicode-range: U+2010-2015, U+2212, U+FE0?;\n}\n"],
    ["app/page.tsx", `<style>{\`${face}\`}</style>`],
  ])("passes the U+ ranges of a unicode-range descriptor in %s", (file, text) => {
    expect(scanText(file, text)).toEqual([]);
  });

  test.each([
    ["a phone number after the range", `${face.slice(0, -1)};content:"${mobile.join(" ")}"}`],
    ["a phone number instead of U+ syntax", `@font-face{unicode-range:${mobile.join(" ")}}`],
    ["a phone number after a U+ range in the same value", `@font-face{unicode-range:U+2212 ${mobile.join(" ")}}`],
  ])("still fails %s", (_name, text) => {
    expect(scanText("out/_next/static/chunks/font.css", text)).toEqual([expect.stringMatching(/^clean\/phone: /)]);
  });
});

describe("check-clean after a dropped prose match", () => {
  const referee = `Contact my referee at ${["sam.lee", "uq.edu.au"].join(at)} for a reference.`;

  test.each([
    referee,
    `Email me at ${["first.last", "uni.edu.au"].join(at)}`,
    ["reach her at jane.doe", "uq.edu.au"].join(" (at) "),
  ])("fails the real address in %j", (line) => {
    expect(scanText("content/referees.ts", line)).toEqual([
      expect.stringMatching(/^clean\/email: content\/referees\.ts:1: /),
    ]);
  });

  test("fails an address on the line after a sentence ending in 'at <word>.'", () => {
    expect(scanText("content/referees.ts", `Lecturer at QUT.\n${["jane.doe", "qut.edu.au"].join(at)}\n`)).toEqual([
      expect.stringMatching(/^clean\/email: content\/referees\.ts:2: /),
    ]);
  });

  test.each(["I studied at uq.edu.au", "code at github.com/example", "switch at halfway. The"])(
    "still passes the prose %j",
    (line) => {
      expect(scanText("content/notes.ts", line)).toEqual([]);
    },
  );

  test("fails the same sentence in a built page", () => {
    const root = folder({ "out/referees/index.html": `<p>${referee}</p>` }, false);
    expect(checkBuilt(root)).toEqual([expect.stringMatching(/^clean\/email: out\/referees\/index\.html:1: /)]);
  });
});

describe("check-clean run time", () => {
  test("decides a 10,000-digit transform argument in under 100 ms", () => {
    const value = `rotate(45.${"0".repeat(10_000)}1deg)`;
    const started = performance.now();
    expect(scanText("public/a.svg", `<svg><g transform="${value}" /></svg>`)).toEqual([
      expect.stringMatching(/^clean\/phone: /),
    ]);
    expect(performance.now() - started).toBeLessThan(100);
  });

  test("scans a 1 MB mixed file in under 2 s", () => {
    const chunk = [
      `export const note = "I studied at uq.edu.au and publish code at github.com/example.";`,
      `<svg viewBox="${"0 0 24 24"}"><path d="${unsplit("M12 0C5.37 0 0 5.3|7 0 12")}" transform="translate(1, 2) rotate(45)" /></svg>`,
      `<style>{\`.a { color: ${unsplit("rgb(18 22| 31 / 60%)")}; margin: 0 auto; }\`}</style>`,
      `Built 2026-11-30 with v16.4.6; ${"x8Q_k2Lm".repeat(3)} and ${"lorem ipsum dolor sit amet ".repeat(4)}`,
      `mailto:${contact} at 10:30, ${["12", "345"].join(" ")} items, ${"a.b-c_d".repeat(5)}`,
    ].join("\n");
    const text = `${chunk}\n`.repeat(Math.ceil(1_000_000 / (chunk.length + 1)));
    const started = performance.now();
    expect(scanText("app/page.tsx", text)).toEqual([]);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe("check-clean on commit messages", () => {
  const noreply = ["noreply", "anthropic.com"].join(at);

  test("skips only the exact attribution trailer", () => {
    expect(scanMessage(Buffer.from(`Add a\n\nCo-Authored-By: Claude Opus 5.5 <${noreply}>\n`), "m")).toEqual([]);
  });

  test.each([
    `Co-Authored-By: Claude Sonnet 5 <${noreply}>`,
    `Co-Authored-By: Claude Opus 5.5 <${noreply}> `,
    `Ask ${noreply}`,
    ` Co-Authored-By: Claude Opus 5.5 <${noreply}>`,
  ])("fails any other line holding that address: %j", (line) => {
    expect(scanMessage(Buffer.from(`Add a\n\n${line}\n`), "m")).toEqual([
      expect.stringMatching(/^clean\/email: m:3: /),
    ]);
  });

  const support = ["support", "github.com"].join(at);

  test("skips only Dependabot's exact sign-off trailer", () => {
    expect(scanMessage(Buffer.from(`Bump a\n\nSigned-off-by: dependabot[bot] <${support}>\n`), "m")).toEqual([]);
  });

  test.each([
    `Signed-off-by: someone <${support}>`,
    `Signed-off-by: dependabot[bot] <${support}> `,
    ` Signed-off-by: dependabot[bot] <${support}>`,
    `Ask ${support}`,
  ])("fails any other line holding Dependabot's sign-off address: %j", (line) => {
    expect(scanMessage(Buffer.from(`Bump a\n\n${line}\n`), "m")).toEqual([
      expect.stringMatching(/^clean\/email: m:3: /),
    ]);
  });
});

describe("check-clean on package-lock.json", () => {
  const lock = (entry: object, top: object = {}) =>
    JSON.stringify({ name: "x", ...top, packages: { "node_modules/glob": { version: "7.2.3", ...entry } } }, null, 2);
  const notice = `Ask ${["i", "izs.me"].join(at)} or ring ${mobile.join(" ")}`;

  test("skips the deprecation notice of a package entry", () => {
    expect(scanLockfile("package-lock.json", lock({ deprecated: notice }))).toEqual([]);
  });

  test("scans every other field", () => {
    expect(scanLockfile("package-lock.json", lock({ funding: call }))).toEqual([
      expect.stringMatching(/^clean\/phone: package-lock\.json:\d+: /),
    ]);
  });

  test("scans the deprecated field of the project's own root entry", () => {
    const text = JSON.stringify({ name: "x", packages: { "": { name: "x", deprecated: notice } } }, null, 2);
    expect(scanLockfile("package-lock.json", text)).toEqual([
      expect.stringMatching(/^clean\/phone: package-lock\.json:\d+: /),
      expect.stringMatching(/^clean\/email: package-lock\.json:\d+: /),
    ]);
  });

  test("scans a deprecated field outside a package entry", () => {
    expect(scanLockfile("package-lock.json", lock({}, { deprecated: call }))).toEqual([
      expect.stringMatching(/^clean\/phone: package-lock\.json:3: /),
    ]);
  });

  test("fails a duplicate key anywhere, which JSON.parse would hide", () => {
    const text = lock({}).replace('"version": "7.2.3"', `"license": "${call}",\n"license": "ISC",\n"version": "7.2.3"`);
    expect(scanLockfile("package-lock.json", text)).toEqual([
      expect.stringMatching(/^clean\/lockfile: package-lock\.json:\d+: duplicate key "license"/),
      expect.stringMatching(/^clean\/phone: package-lock\.json:\d+: /),
    ]);
  });

  test("fails a lockfile that is not JSON", () => {
    expect(scanLockfile("package-lock.json", "{ nope")).toEqual([expect.stringMatching(/^clean\/lockfile: /)]);
  });

  test("routes package-lock.json through the lockfile rules", () => {
    expect(checkClean(folder({ "package-lock.json": lock({ deprecated: notice }) }))).toEqual([]);
  });
});

describe("check-clean --built", () => {
  test("fails a phone number assembled at build time, in html and txt output", () => {
    const root = folder(
      {
        "out/index.html": `<p>call <span>${mobile[0] ?? ""}</span> <span>${mobile.slice(1).join(" ")}</span></p>`,
        "out/contact/index.txt": `0:["$","p",null,{"children":"${["referee", "example.org"].join(at)}"}]`,
        "out/_next/static/chunks/a.js": call,
      },
      false,
    );
    expect(checkBuilt(root).sort()).toEqual([
      expect.stringMatching(/^clean\/email: out\/contact\/index\.txt:1: /),
      expect.stringMatching(/^clean\/phone: out\/index\.html:1: /),
    ]);
  });

  test("fails a phone number in built css and svg output", () => {
    const root = folder(
      {
        "out/_next/static/css/a.css": `.b::after{content:"Call ${mobile.join(" ")}"}`,
        "out/icons/card.svg": `<svg><text>${mobile.join(" ")}</text></svg>`,
      },
      false,
    );
    expect(checkBuilt(root).sort()).toEqual([
      expect.stringMatching(/^clean\/phone: out\/_next\/static\/css\/a\.css:1: /),
      expect.stringMatching(/^clean\/phone: out\/icons\/card\.svg:1: /),
    ]);
  });

  test("passes clean output and fails when there is none", () => {
    expect(checkBuilt(folder({ "out/index.html": `<a href="mailto:${contact}">Email</a>` }, false))).toEqual([]);
    expect(checkBuilt(folder({}, false))).toEqual([expect.stringMatching(/^clean\/built: /)]);
  });
});

describe("check-clean --built on a real Next.js build", () => {
  let site = "";
  let problems: string[] = [];
  const icon = (extra: string, title = "") =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"${extra}>${title}<path d="${spacedPath}" /></svg>`;
  const page = (svg: string) =>
    `export default function Page() {\n  return (\n    <main>\n      <h1>Fixture page</h1>\n      ${svg}\n    </main>\n  );\n}\n`;

  beforeAll(() => {
    mkdirSync(join(project, "test-results"), { recursive: true });
    site = mkdtempSync(join(project, "test-results", "built-site-"));
    for (const route of ["geometry", "title", "label"]) {
      mkdirSync(join(site, "app", route), { recursive: true });
    }
    writeFileSync(join(site, "next.config.mjs"), 'export default { output: "export", trailingSlash: true };\n');
    writeFileSync(
      join(site, "app", "layout.jsx"),
      'export default function Layout({ children }) { return <html lang="en"><body>{children}</body></html>; }\n',
    );
    writeFileSync(join(site, "app", "geometry", "page.jsx"), page(icon("")));
    writeFileSync(join(site, "app", "title", "page.jsx"), page(icon("", `<title>${mobile.join(" ")}</title>`)));
    writeFileSync(join(site, "app", "label", "page.jsx"), page(icon(` aria-label="${mobile.join(" ")}"`)));
    const build = spawnSync(process.execPath, [join(project, "node_modules", "next", "dist", "bin", "next"), "build"], {
      cwd: site,
      encoding: "utf8",
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
      stdio: "pipe",
    });
    expect(build.status, [build.error?.message, build.stdout, build.stderr].filter(Boolean).join("\n")).toBe(0);
    problems = checkBuilt(site);
  }, 180_000);

  afterAll(() => {
    rmSync(site, { recursive: true, force: true });
  });

  test("passes a page whose inline SVG path data reaches both the markup and the inline RSC payload", () => {
    const html = readFileSync(join(site, "out", "geometry", "index.html"), "utf8");
    expect(html).toContain(`d="${spacedPath}"`);
    expect(html.match(/<script>self\.__next_f\.push\([\s\S]*?<\/script>/g)?.join("")).toContain(spacedPath);
    expect(problems.filter((problem) => !/ out\/(?:title|label)[/.]/.test(problem))).toEqual([]);
  });

  test("fails the same page with a phone number in the SVG's <title> or aria-label", () => {
    expect(problems.every((problem) => problem.startsWith("clean/phone: "))).toBe(true);
    expect(problems).toContainEqual(expect.stringMatching(/^clean\/phone: out\/title\/index\.html:/));
    expect(problems).toContainEqual(expect.stringMatching(/^clean\/phone: out\/title\/index\.txt:/));
    expect(problems).toContainEqual(expect.stringMatching(/^clean\/phone: out\/label\/index\.html:/));
    expect(problems).toContainEqual(expect.stringMatching(/^clean\/phone: out\/label\/index\.txt:/));
  });
});
