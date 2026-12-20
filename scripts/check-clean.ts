import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import ts from "typescript";

const identityPath = "../content/public-identity.ts";
const identitySource = readFileSync(new URL(identityPath, import.meta.url), "utf8");
const [statement] = ts.createSourceFile(identityPath, identitySource, ts.ScriptTarget.Latest).statements;
const identity = statement && ts.isVariableStatement(statement) ? statement.declarationList.declarations[0] : undefined;
if (
  !identity ||
  !ts.isIdentifier(identity.name) ||
  identity.name.text !== "publicIdentity" ||
  !identity.initializer ||
  !ts.isObjectLiteralExpression(identity.initializer)
) {
  throw new Error("Expected a publicIdentity object literal");
}

const { email, github, linkedin } = Object.fromEntries(
  identity.initializer.properties.map((field) => {
    if (!ts.isPropertyAssignment(field) || !ts.isIdentifier(field.name) || !ts.isStringLiteral(field.initializer)) {
      throw new Error("Expected public identity fields to be named string literals");
    }
    return [field.name.text, field.initializer.text] as const;
  }),
);
if (!email || !github || !linkedin) {
  throw new Error("Expected public identity email, GitHub and LinkedIn values");
}

export const publicContactEmail = email;
export const linkedinProfile = linkedin.replace(/^https:\/\/www\./u, "").replace(/\/$/u, "");
export const githubRepositoryPrefix = `${github}/`;
const contactAddress = publicContactEmail.toLowerCase();

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const ownUrls = new RegExp(
  [
    `(?<![\\w.-])(?:https?://)?(?:www\\.)?${escapeRegExp(linkedinProfile)}/?(?![\\w-])`,
    `(?<![\\w.-])${escapeRegExp(githubRepositoryPrefix)}[A-Za-z0-9\\-._~/%?=&#]*`,
  ].join("|"),
  "giu",
);

const svgInlineExtensions: ReadonlySet<string> = new Set([".html", ".htm", ".tsx", ".jsx", ".mdx"]);
const svgElement = /<svg\b[^]*?<\/svg ?>/giu;
const pathData = /^\s*[Mm][\d.,+\-eE\sMmLlHhVvCcSsQqTtAaZz]*$/u;
const numberList = /^[\d.,+\-eE\s]*$/u;
const transformFunctions: ReadonlySet<string> = new Set(["matrix", "translate", "scale", "rotate", "skewX", "skewY"]);

function skip(value: string, index: number, pattern: RegExp): number {
  let position = index;
  while (position < value.length && pattern.test(value[position] ?? "")) position += 1;
  return position;
}

function svgNumberEnd(value: string, index: number): number {
  const start = value[index] === "+" || value[index] === "-" ? index + 1 : index;
  let end = skip(value, start, /\d/u);
  let digits = end - start;
  if (value[end] === ".") {
    const fraction = skip(value, end + 1, /\d/u);
    digits += fraction - end - 1;
    end = fraction;
  }
  if (digits === 0) return -1;
  if (value[end] === "e" || value[end] === "E") {
    const exponentStart = value[end + 1] === "+" || value[end + 1] === "-" ? end + 2 : end + 1;
    const exponentEnd = skip(value, exponentStart, /\d/u);
    if (exponentEnd === exponentStart) return -1;
    end = exponentEnd;
  }
  return end;
}

function isTransformList(value: string): boolean {
  let position = skip(value, 0, /\s/u);
  let functions = 0;
  while (position < value.length) {
    const nameEnd = skip(value, position, /[A-Za-z]/u);
    if (!transformFunctions.has(value.slice(position, nameEnd))) return false;
    position = skip(value, nameEnd, /\s/u);
    if (value[position] !== "(") return false;
    position = skip(value, position + 1, /\s/u);
    for (let argument = 0; ; argument += 1) {
      if (argument > 0) position = skip(value, position, /[\s,]/u);
      if (value[position] === ")" && argument > 0) break;
      const end = svgNumberEnd(value, position);
      if (end === -1) return false;
      position = end;
    }
    functions += 1;
    position = skip(value, position + 1, /[\s,]/u);
  }
  return functions > 0;
}

const geometryValue: ReadonlyMap<string, (value: string) => boolean> = new Map([
  ["d", (value: string) => pathData.test(value)],
  ["points", (value: string) => numberList.test(value)],
  ["viewbox", (value: string) => numberList.test(value)],
  ["transform", isTransformList],
]);
const rscSvg = /\[ ?"\$" ?, ?"svg"/gu;
const rscGeometry = /("(d|points|viewBox|transform)" ?: ?")([^"]*)"/gu;

const unicodeRangeDescriptor = /(?<![\w-])unicode-range\s*:([^;}]*)/giu;
const unicodeRangeList =
  /^\s*u\+[0-9a-f?]{1,6}(?:-[0-9a-f]{1,6})?(?:\s*,\s*u\+[0-9a-f?]{1,6}(?:-[0-9a-f]{1,6})?)*\s*$/iu;

const colourFunction = /(?<!\w)(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/giu;
const styleElement = /(<style\b[^>]*>)([^]*?)(?=<\/style ?>)/giu;
const styleAttribute = /( style ?= ?)(?:"([^"]*)"|'([^']*)')/giu;

const binaryExtensions: ReadonlySet<string> = new Set([
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".gif",
  ".ico",
  ".avif",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".pdf",
  ".zip",
]);

const builtExtensions: ReadonlySet<string> = new Set([".html", ".txt", ".css", ".svg"]);

const namedEntities: Readonly<Record<string, string>> = {
  amp: "&",
  commat: "@",
  period: ".",
  plus: "+",
  lpar: "(",
  rpar: ")",
  lsqb: "[",
  rsqb: "]",
  lbrack: "[",
  rbrack: "]",
  lcub: "{",
  rcub: "}",
  lbrace: "{",
  rbrace: "}",
  sol: "/",
  bsol: "\\",
  lowbar: "_",
  hyphen: "-",
  dash: "-",
  ndash: "–",
  mdash: "—",
  horbar: "―",
  minus: "−",
  num: "#",
  percnt: "%",
  equals: "=",
  colon: ":",
  semi: ";",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  newline: "\n",
  tab: "\t",
  nbsp: " ",
};

const unknownEntityReplacement = " ";

const separators =
  "[\\s()/.+_\\p{Pd}\\u2212\\u00b7\\u2022\\u2027\\u2219\\u30fb\\u22c5\\u2e31\\u2e33\\u25cf\\u2043\\u30fc]";
const phoneCandidate = new RegExp(`\\+?\\d+(?:${separators}{1,3}\\d+)*`, "gu");
const minimumPhoneDigits = 8;

const day = "(?:0?[1-9]|[12]\\d|3[01])";
const month = "(?:0?[1-9]|1[0-2])";
const year = "(?:19|20)\\d{2}";
const datePattern = new RegExp(
  `(?<!\\d)(?:${year}([-/.])${month}\\1${day}|${day}([-/.])${day}\\2${year})(?!\\d)`,
  "gu",
);

const versionPattern =
  /(?<![+\d.])(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?(?!\.?\d)/g;

const blobRun = /[A-Za-z0-9+=_]{16,}/g;
const blobMinimumAlternations = 3;

const localChar = "[\\p{L}\\p{N}\\p{M}._%+\\-]";
const local = `${localChar}+`;
const label = "[\\p{L}\\p{N}\\p{M}\\-]+";
const atSign = "(?: ?(?:@|[\\[({] ?at ?[\\])}]) ?| at )";
const dot = "(?: ?(?:\\.|[\\[({] ?dot ?[\\])}]) ?| dot )";
const emailPattern = new RegExp(
  `(?<!${localChar})${local}${atSign}${label}(?:${dot}${label})*${dot}[\\p{L}\\p{M}]{2,24}(?![\\p{L}\\p{M}])`,
  "giu",
);
const proseAt = new RegExp(`^${local} at ${label}(?:\\. ?${label})+$`, "iu");
const atForms = new RegExp(`^${atSign}$`, "iu");
const dotForms = new RegExp(`^${dot}$`, "iu");

type Mapped = { readonly text: string; readonly lines: readonly number[] };

function mapLines(text: string): Mapped {
  const lines: number[] = new Array<number>(text.length);
  let line = 1;
  for (let i = 0; i < text.length; i += 1) {
    lines[i] = line;
    if (text[i] === "\n") line += 1;
  }
  return { text, lines };
}

function rewrite(input: Mapped, pattern: RegExp, replace: (match: RegExpExecArray) => string): Mapped {
  let text = "";
  const lines: number[] = [];
  let last = 0;
  for (const match of input.text.matchAll(pattern)) {
    text += input.text.slice(last, match.index);
    for (let i = last; i < match.index; i += 1) lines.push(input.lines[i] ?? 0);
    const output = replace(match);
    text += output;
    const line = input.lines[match.index] ?? 0;
    for (let i = 0; i < output.length; i += 1) lines.push(line);
    last = match.index + match[0].length;
  }
  if (last === 0) return input;
  text += input.text.slice(last);
  for (let i = last; i < input.text.length; i += 1) lines.push(input.lines[i] ?? 0);
  return { text, lines };
}

function codePoint(code: number): string {
  return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : "�";
}

function decodeEntities(input: Mapped): Mapped {
  return rewrite(input, /&(?:#(\d{1,8})|#[xX]([0-9a-fA-F]{1,7})|([A-Za-z][A-Za-z0-9]{1,31}))(;?)/g, (match) => {
    const [whole, dec, hex, name, semicolon] = match;
    if (dec !== undefined) return codePoint(parseInt(dec, 10));
    if (hex !== undefined) return codePoint(parseInt(hex, 16));
    const known = namedEntities[(name ?? "").toLowerCase()];
    if (known !== undefined) return known;
    return semicolon === ";" ? unknownEntityReplacement : whole;
  });
}

function decodePercents(input: Mapped): Mapped {
  return rewrite(input, /(?:%[0-9A-Fa-f]{2})+/g, (match) =>
    Buffer.from(match[0].replace(/%/g, ""), "hex").toString("utf8"),
  );
}

const simpleEscapes: Readonly<Record<string, string>> = { n: "\n", t: "\t", r: "\r", v: "\v" };

function decodeBackslashes(input: Mapped): Mapped {
  return rewrite(
    input,
    /\\(?:u\{([0-9a-fA-F]{1,6})\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|(\r\n|[\n\r])|([^]))/gu,
    (match) => {
      const [, braced, four, two, css, newline, other] = match;
      if (braced !== undefined) return codePoint(parseInt(braced, 16));
      if (four !== undefined) return String.fromCharCode(parseInt(four, 16));
      if (two !== undefined) return String.fromCharCode(parseInt(two, 16));
      if (css !== undefined) return codePoint(parseInt(css, 16));
      if (newline !== undefined) return "";
      return simpleEscapes[other ?? ""] ?? other ?? "";
    },
  );
}

function compatibilityForms(input: Mapped): Mapped {
  return rewrite(input, /[^\x00-\x7f]/gu, (match) => match[0].normalize("NFKC"));
}

function deleteInvisible(input: Mapped): Mapped {
  return rewrite(input, /(?![\t\n\v\f\r])[\p{Cf}\p{Cc}\p{Default_Ignorable_Code_Point}⠀]/gu, () => "");
}

function collapseWhitespace(input: Mapped): Mapped {
  return rewrite(input, /\s+/gu, () => " ");
}

export function normalise(text: string): Mapped {
  let current = mapLines(text);
  for (;;) {
    const next = collapseWhitespace(
      deleteInvisible(compatibilityForms(decodeBackslashes(decodePercents(decodeEntities(current))))),
    );
    if (next.text === current.text) return next;
    current = next;
  }
}

function alternations(run: string): number {
  let count = 0;
  let previous: "letter" | "digit" | undefined;
  for (const char of run) {
    const kind = /\d/.test(char) ? "digit" : /[A-Za-z]/.test(char) ? "letter" : undefined;
    if (kind === undefined) continue;
    if (previous !== undefined && kind !== previous) count += 1;
    previous = kind;
  }
  return count;
}

const blank = (text: string) => "#".repeat(text.length);

type Span = readonly [start: number, end: number];

function blankSpans(text: string, spans: readonly Span[]): string {
  if (spans.length === 0) return text;
  const units = text.split("");
  for (const [start, end] of spans) units.fill("#", start, end);
  return units.join("");
}

function isGeometry(name: string, value: string): boolean {
  return geometryValue.get(name.toLowerCase())?.(value) ?? false;
}

function closing(text: string, start: number): number {
  const open = text[start];
  if (open === '"' || open === "'" || open === "`") {
    const end = text.indexOf(open, start + 1);
    return end === -1 ? text.length : end + 1;
  }
  let depth = 0;
  let index = start;
  while (index < text.length) {
    const char = text[index];
    if (char === '"' || char === "'" || char === "`") {
      index = closing(text, index);
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    index += 1;
    if (depth === 0) return index;
  }
  return text.length;
}

function literal(value: string): string | undefined {
  const inner = /^\{ ?([^]*?) ?\}$/u.exec(value)?.[1] ?? value;
  const quoted = /^(["'`])([^]*)\1$/u.exec(inner);
  if (quoted !== null) return quoted[2];
  return value.startsWith("{") ? undefined : value;
}

function unquotedEnd(text: string, start: number): number {
  let index = start;
  while (index < text.length && !/[\s>]/u.test(text[index] ?? "")) index += 1;
  return index;
}

function tagGeometry(text: string, start: number, spans: Span[]): number {
  let index = start + 1;
  while (index < text.length && !/[\s/>]/u.test(text[index] ?? "")) index += 1;
  while (index < text.length) {
    const char = text[index] ?? "";
    if (char === ">") return index + 1;
    if (char === "{" || char === '"' || char === "'") {
      index = closing(text, index);
      continue;
    }
    if (/[\s/]/u.test(char)) {
      index += 1;
      continue;
    }
    const nameStart = index;
    while (index < text.length && !/[\s=/>"'{]/u.test(text[index] ?? "")) index += 1;
    const name = text.slice(nameStart, index);
    let valueStart = index;
    while (text[valueStart] === " ") valueStart += 1;
    if (text[valueStart] !== "=") continue;
    valueStart += 1;
    while (text[valueStart] === " ") valueStart += 1;
    const first = text[valueStart] ?? "";
    const valueEnd = "\"'{".includes(first) ? closing(text, valueStart) : unquotedEnd(text, valueStart);
    const value = literal(text.slice(valueStart, valueEnd));
    if (value !== undefined && isGeometry(name, value)) spans.push([valueStart, valueEnd]);
    index = valueEnd;
  }
  return text.length;
}

function markupGeometry(text: string, from: number, to: number, spans: Span[]): void {
  let index = from;
  while (index < to) {
    if (text.startsWith("<!--", index)) {
      const end = text.indexOf("-->", index + 4);
      index = end === -1 ? to : end + 3;
    } else if (text[index] === "<" && /[A-Za-z]/u.test(text[index + 1] ?? "")) {
      index = tagGeometry(text, index, spans);
    } else {
      index += 1;
    }
  }
}

function rscGeometrySpans(text: string, spans: Span[]): void {
  for (const match of text.matchAll(rscSvg)) {
    let depth = 0;
    let end = match.index;
    for (; end < text.length; end += 1) {
      if (text[end] === "[") depth += 1;
      if (text[end] === "]") depth -= 1;
      if (depth === 0) break;
    }
    const region = text.slice(match.index, end + 1);
    for (const value of region.matchAll(rscGeometry)) {
      const [, prefix = "", name = "", data = ""] = value;
      if (!isGeometry(name, data)) continue;
      const start = match.index + value.index + prefix.length;
      spans.push([start, start + data.length]);
    }
  }
}

function blankSvgGeometry(text: string, extension: string): string {
  const spans: Span[] = [];
  if (extension === ".svg") markupGeometry(text, 0, text.length, spans);
  if (svgInlineExtensions.has(extension)) {
    for (const match of text.matchAll(svgElement)) {
      markupGeometry(text, match.index, match.index + match[0].length, spans);
    }
  }
  if (extension === ".txt" || extension === ".html" || extension === ".htm") rscGeometrySpans(text, spans);
  return blankSpans(text, spans);
}

function cssColourSpans(css: string, offset: number, spans: Span[]): void {
  const code: boolean[] = new Array<boolean>(css.length).fill(false);
  const values: Span[] = [];
  let valueStart: number | undefined;
  let index = 0;
  while (index < css.length) {
    const char = css[index];
    const stop = css.startsWith("/*", index)
      ? css.indexOf("*/", index + 2)
      : char === '"' || char === "'"
        ? css.indexOf(char, index + 1)
        : undefined;
    if (stop !== undefined) {
      index = stop === -1 ? css.length : stop + (char === "/" ? 2 : 1);
      continue;
    }
    code[index] = true;
    if (char === ":" && valueStart === undefined) valueStart = index + 1;
    else if ((char === ";" || char === "}") && valueStart !== undefined) {
      values.push([valueStart, index]);
      valueStart = undefined;
    } else if (char === "{") valueStart = undefined;
    index += 1;
  }
  if (valueStart !== undefined) values.push([valueStart, css.length]);
  for (const match of css.matchAll(colourFunction)) {
    const value = values.find(([start, end]) => start <= match.index && match.index < end);
    if (value === undefined || code[match.index] !== true) continue;
    const open = match.index + match[0].length;
    let depth = 1;
    let close = open;
    for (; close < value[1] && depth > 0; close += 1) {
      if (code[close] !== true) continue;
      if (css[close] === "(") depth += 1;
      if (css[close] === ")") depth -= 1;
    }
    if (depth !== 0) continue;
    for (let position = open; position < close - 1; position += 1) {
      if (code[position] === true) spans.push([offset + position, offset + position + 1]);
    }
  }
}

function blankColours(text: string, extension: string): string {
  const spans: Span[] = [];
  if (extension === ".css") cssColourSpans(text, 0, spans);
  else {
    for (const match of text.matchAll(styleElement)) {
      const [, open = "", css = ""] = match;
      cssColourSpans(css, match.index + open.length, spans);
    }
    for (const match of text.matchAll(styleAttribute)) {
      const [, prefix = "", double, single] = match;
      cssColourSpans(double ?? single ?? "", match.index + prefix.length + 1, spans);
    }
  }
  return blankSpans(text, spans);
}

function onlyYears(candidate: string): boolean {
  if (candidate.startsWith("+")) return false;
  return candidate
    .split(/\D+/)
    .filter((group) => group !== "")
    .every(
      (group) =>
        group.length % 4 === 0 &&
        (group.match(/\d{4}/g) ?? []).every((year) => Number(year) >= 1900 && Number(year) <= 2099),
    );
}

function blankUnicodeRanges(text: string): string {
  return text.replace(unicodeRangeDescriptor, (whole, value: string) =>
    unicodeRangeList.test(value) ? whole.slice(0, whole.length - value.length) + blank(value) : whole,
  );
}

function maskNonPhones(text: string, extension: string): string {
  return blankUnicodeRanges(blankColours(blankSvgGeometry(text.replace(ownUrls, blank), extension), extension))
    .replace(datePattern, (match) => blank(match))
    .replace(versionPattern, (match, major: string, minor: string, patch: string) =>
      [major, minor, patch].some((value) => value.length === 1) ? blank(match) : match,
    )
    .replace(blobRun, (match) => (alternations(match) >= blobMinimumAlternations ? blank(match) : match));
}

function canonicalAddress(address: string): string {
  return address
    .replace(new RegExp(atSign, "giu"), (form) => (atForms.test(form) ? "@" : form))
    .replace(new RegExp(dot, "giu"), (form) => (dotForms.test(form) ? "." : form))
    .toLowerCase();
}

function withoutMarkup(input: Mapped): Mapped {
  return collapseWhitespace(rewrite(input, /<!--[^]*?-->|<\/?[A-Za-z][^<>]*>/g, () => ""));
}

function phoneFindings(label: string, { text, lines }: Mapped): string[] {
  const problems: string[] = [];
  for (const match of text.matchAll(phoneCandidate)) {
    if (match[0].replace(/\D/g, "").length < minimumPhoneDigits || onlyYears(match[0])) continue;
    const start = match.index + (match[0].startsWith("+") ? 1 : 0);
    problems.push(`clean/phone: ${label}:${lines[start] ?? 0}: a phone number may not enter the repo`);
  }
  return problems;
}

function addressFindings(label: string, { text, lines }: Mapped): string[] {
  const problems: string[] = [];
  const pattern = new RegExp(emailPattern.source, emailPattern.flags);
  const addresses: RegExpExecArray[] = [];
  for (let match = pattern.exec(text); match !== null; match = pattern.exec(text)) {
    if (proseAt.test(match[0])) {
      pattern.lastIndex = match.index + match[0].search(/ at /iu) + " at ".length;
      continue;
    }
    addresses.push(match);
  }
  for (const match of addresses) {
    if (canonicalAddress(match[0]) === contactAddress) continue;
    problems.push(
      `clean/email: ${label}:${lines[match.index] ?? 0}: the only email address allowed is the contact address`,
    );
  }
  return problems;
}

export function scanText(file: string, text: string, label = file): string[] {
  const flat = normalise(text);
  const masked = { text: maskNonPhones(flat.text, extname(file).toLowerCase()), lines: flat.lines };
  return [
    ...new Set([
      ...phoneFindings(label, masked),
      ...phoneFindings(label, withoutMarkup(masked)),
      ...addressFindings(label, flat),
      ...addressFindings(label, withoutMarkup(flat)),
    ]),
  ];
}

type Json = { readonly text: string; position: number; readonly problems: string[]; readonly notices: number[][] };

function lineAt(text: string, position: number): number {
  let line = 1;
  for (let i = 0; i < position && i < text.length; i += 1) if (text[i] === "\n") line += 1;
  return line;
}

function skipSpace(json: Json): void {
  while (/[ \t\n\r]/.test(json.text[json.position] ?? "")) json.position += 1;
}

function readToken(json: Json, pattern: RegExp): string {
  pattern.lastIndex = json.position;
  const match = pattern.exec(json.text);
  if (match === null) throw new Error(`unexpected input at line ${lineAt(json.text, json.position)}`);
  json.position += match[0].length;
  return match[0];
}

const stringToken = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
const literalToken = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;

function expect(json: Json, char: string): void {
  skipSpace(json);
  if (json.text[json.position] !== char) {
    throw new Error(`expected ${char} at line ${lineAt(json.text, json.position)}`);
  }
  json.position += 1;
}

function readValue(json: Json, path: readonly string[], file: string): void {
  skipSpace(json);
  const char = json.text[json.position];
  if (char === "{") {
    json.position += 1;
    const keys = new Set<string>();
    skipSpace(json);
    if (json.text[json.position] === "}") {
      json.position += 1;
      return;
    }
    for (;;) {
      skipSpace(json);
      const keyStart = json.position;
      const key: unknown = JSON.parse(readToken(json, stringToken));
      if (typeof key !== "string") throw new Error(`expected a key at line ${lineAt(json.text, keyStart)}`);
      if (keys.has(key)) {
        json.problems.push(
          `clean/lockfile: ${file}:${lineAt(json.text, keyStart)}: duplicate key ${JSON.stringify(key)} in package-lock.json`,
        );
      }
      keys.add(key);
      expect(json, ":");
      readValue(json, [...path, key], file);
      skipSpace(json);
      if (json.text[json.position] === ",") {
        json.position += 1;
        continue;
      }
      expect(json, "}");
      return;
    }
  }
  if (char === "[") {
    json.position += 1;
    skipSpace(json);
    if (json.text[json.position] === "]") {
      json.position += 1;
      return;
    }
    for (let index = 0; ; index += 1) {
      readValue(json, [...path, String(index)], file);
      skipSpace(json);
      if (json.text[json.position] === ",") {
        json.position += 1;
        continue;
      }
      expect(json, "]");
      return;
    }
  }
  if (char === '"') {
    const start = json.position;
    readToken(json, stringToken);
    if (
      path.length === 3 &&
      path[0] === "packages" &&
      (path[1] ?? "").startsWith("node_modules/") &&
      path[2] === "deprecated"
    ) {
      json.notices.push([start, json.position]);
    }
    return;
  }
  readToken(json, literalToken);
}

export function scanLockfile(file: string, text: string): string[] {
  const json: Json = { text, position: 0, problems: [], notices: [] };
  try {
    readValue(json, [], file);
    skipSpace(json);
    if (json.position !== text.length) throw new Error(`trailing input at line ${lineAt(text, json.position)}`);
  } catch (error) {
    return [
      `clean/lockfile: ${file}: package-lock.json is not valid JSON (${error instanceof Error ? error.message : String(error)})`,
    ];
  }
  let scanned = text;
  for (const [start = 0, end = 0] of json.notices) {
    scanned = scanned.slice(0, start) + " ".repeat(end - start) + scanned.slice(end);
  }
  return [...json.problems, ...scanText(file, scanned)];
}

function readText(file: string, bytes: Buffer): { readonly text: string } | { readonly problem: string } {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { problem: `clean/encoding: ${file}: text must be valid UTF-8` };
  }
  if (text.includes("\0")) return { problem: `clean/encoding: ${file}: text may not hold a NUL byte` };
  return { text };
}

export function scanFile(file: string, bytes: Buffer, label = file): string[] {
  if (binaryExtensions.has(extname(file).toLowerCase())) return [];
  const read = readText(label, bytes);
  if ("problem" in read) return [read.problem];
  if (file === "package-lock.json") return scanLockfile(label, read.text);
  return scanText(file, read.text, label);
}

const dependabotSignOff = new RegExp(
  `^Signed-off-by: dependabot\\[bot\\] <${["support", "github\\.com"].join("@")}>$`,
  "gmu",
);

const attributionTrailer = new RegExp(
  `^Co-Authored-By: Claude Opus 5\\.5 <${["noreply", "anthropic\\.com"].join("@")}>$`,
  "gmu",
);

export function scanMessage(bytes: Buffer, label: string, predatesTrailerRule = false): string[] {
  const read = readText(label, bytes);
  if ("problem" in read) return [read.problem];
  const signOffSkipped = read.text.replace(dependabotSignOff, "");
  const text = predatesTrailerRule ? signOffSkipped.replace(attributionTrailer, "") : signOffSkipped;
  return scanText("COMMIT_EDITMSG", text, label);
}

function listFiles(root: string): string[] {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter((file) => file !== "");
}

export function checkClean(root: string): string[] {
  const problems: string[] = [];
  for (const file of listFiles(root)) {
    const path = join(root, file);
    if (!existsSync(path) || !statSync(path).isFile()) continue;
    problems.push(...scanFile(file, readFileSync(path)));
  }
  return problems;
}

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  });
}

export function checkBuilt(root: string): string[] {
  const out = join(root, "out");
  if (!existsSync(out)) return ["clean/built: out/ is missing; run npm run build first"];
  const problems: string[] = [];
  for (const path of walk(out)) {
    if (!builtExtensions.has(extname(path).toLowerCase())) continue;
    const file = relative(root, path).split("\\").join("/");
    const read = readText(file, readFileSync(path));
    problems.push(...("problem" in read ? [read.problem] : scanText(file, read.text)));
  }
  return problems;
}

if (import.meta.main) {
  const built = process.argv.includes("--built");
  const problems = built ? checkBuilt(process.cwd()) : checkClean(process.cwd());
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
  else process.stdout.write(built ? "check-clean --built: ok\n" : "check-clean: ok\n");
}
