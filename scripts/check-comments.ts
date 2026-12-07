import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const generated: ReadonlySet<string> = new Set(["next-env.d.ts"]);
const scriptExtensions = /\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/;
const outsideDependencies = ["chromium", "webkit", "firefox", "github-pages"];

type Comment = { readonly pos: number; readonly text: string };

function listFiles(root: string): string[] {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter((file) => file !== "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dependencyNames(root: string): Set<string> {
  const names = new Set(outsideDependencies);
  const path = join(root, "package.json");
  if (!existsSync(path)) return names;
  const manifest: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isRecord(manifest)) return names;
  for (const field of ["dependencies", "devDependencies"]) {
    const group = manifest[field];
    if (isRecord(group)) for (const name of Object.keys(group)) names.add(name);
  }
  return names;
}

function body(text: string): string {
  if (text.startsWith("//")) return text.slice(2).trim();
  return text
    .slice(2, -2)
    .split("\n")
    .map((line) => line.replace(/^\s*\*?/, ""))
    .join("\n")
    .trim();
}

function allowedByContent(comment: Comment, source: string, dependencies: ReadonlySet<string>): boolean {
  const content = body(comment.text);
  if (content.startsWith("SPDX-License-Identifier:") && source.slice(0, comment.pos).trim() === "") return true;
  const gotcha = /^Gotcha\(([^)]+)\): \S/.exec(content);
  if (gotcha?.[1] !== undefined && dependencies.has(gotcha[1])) return true;
  if (/^(?:eslint|stylelint)-disable(?:-next-line|-line)?\b[^\n]*\s--\s+\S/.test(content)) return true;
  if (/^(?:eslint|stylelint)-enable\b/.test(content)) return true;
  return /https:\/\/\S+\/issues\/\d+/.test(content);
}

function hasExport(node: ts.Node): boolean {
  if (ts.isExportAssignment(node) || ts.isExportDeclaration(node)) return true;
  if (!ts.canHaveModifiers(node)) return false;
  return (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
}

function publicNodes(source: ts.SourceFile): ts.Node[] {
  const nodes: ts.Node[] = [];
  const addMembers = (node: ts.Node): void => {
    ts.forEachChild(node, (child) => {
      if (ts.isTypeElement(child) || ts.isClassElement(child)) {
        nodes.push(child);
        addMembers(child);
      } else if (ts.isTypeLiteralNode(child) || ts.isPropertySignature(child)) {
        addMembers(child);
      }
    });
  };
  for (const statement of source.statements) {
    if (!hasExport(statement)) continue;
    nodes.push(statement);
    addMembers(statement);
  }
  return nodes;
}

function scriptComments(source: ts.SourceFile): Comment[] {
  const text = source.text;
  const found = new Map<number, Comment>();
  const jsxText: [number, number][] = [];
  const record = (ranges: ts.CommentRange[] | undefined): void => {
    for (const range of ranges ?? []) found.set(range.pos, { pos: range.pos, text: text.slice(range.pos, range.end) });
  };
  const visit = (node: ts.Node): void => {
    if (node.kind === ts.SyntaxKind.JsxText) jsxText.push([node.pos, node.end]);
    record(ts.getLeadingCommentRanges(text, node.pos));
    record(ts.getTrailingCommentRanges(text, node.end));
    for (const child of node.getChildren(source)) visit(child);
  };
  visit(source);
  return [...found.values()].filter(({ pos }) => !jsxText.some(([start, end]) => pos >= start && pos < end));
}

function checkScript(file: string, text: string, dependencies: ReadonlySet<string>): Comment[] {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : file.endsWith("js") ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const docComments = new Set<number>();
  for (const node of publicNodes(source)) {
    for (const range of ts.getLeadingCommentRanges(text, node.pos) ?? []) {
      if (text.startsWith("/**", range.pos)) docComments.add(range.pos);
    }
  }
  return scriptComments(source).filter(
    (comment) => !docComments.has(comment.pos) && !allowedByContent(comment, text, dependencies),
  );
}

function cssComments(text: string): Comment[] {
  const comments: Comment[] = [];
  let quote: string | undefined;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quote !== undefined) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = undefined;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "/" && text[i + 1] === "*") {
      const close = text.indexOf("*/", i + 2);
      const end = close === -1 ? text.length : close + 2;
      comments.push({ pos: i, text: text.slice(i, end) });
      i = end - 1;
    }
  }
  return comments;
}

function checkCss(text: string, dependencies: ReadonlySet<string>): Comment[] {
  return cssComments(text).filter((comment) => !allowedByContent(comment, text, dependencies));
}

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

export function checkComments(root: string): string[] {
  const dependencies = dependencyNames(root);
  const problems: string[] = [];
  for (const file of listFiles(root)) {
    if (generated.has(file)) continue;
    const isScript = scriptExtensions.test(file);
    if (!isScript && !file.endsWith(".css")) continue;
    const path = join(root, file);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    const bad = isScript ? checkScript(file, text, dependencies) : checkCss(text, dependencies);
    for (const comment of bad) {
      const preview = comment.text.split("\n")[0]?.slice(0, 60) ?? "";
      problems.push(`comments: ${file}:${lineOf(text, comment.pos)}: comment outside the allowlist: ${preview}`);
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = checkComments(process.cwd());
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
  else process.stdout.write("check-comments: ok\n");
}
