import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { sections } from "../content";

type Fence = { readonly lang: string; readonly body: string };

function parseFences(markdown: string): Fence[] {
  const fences: Fence[] = [];
  const pattern = /^```([^\r\n]*)\r?\n([\s\S]*?)^```[ \t]*$/gm;
  for (const match of markdown.matchAll(pattern)) {
    const lang = (match[1] ?? "").trim().toLowerCase();
    const body = match[2] ?? "";
    fences.push({ lang, body });
  }
  return fences;
}

function ciCommands(workflow: string): Set<string> {
  const commands = new Set<string>(["node scripts/serve.ts"]);
  const pattern = /^\s*(?:-\s+)?run:\s*(.+)$/gm;
  for (const match of workflow.matchAll(pattern)) {
    const command = (match[1] ?? "").trim();
    if (command !== "") commands.add(command);
  }
  return commands;
}

test("README covers every section, scrolled chapters, stack, architecture, run/test/deploy, adding a project and limitations", async () => {
  const readme = await readFile("README.md", "utf8");

  for (const { id, label } of sections) {
    expect(readme).toContain(label);
    expect(readme).toContain(`/#${id}`);
  }

  for (const heading of [
    "## Page and sections",
    "## Stack",
    "## Architecture",
    "## Running locally",
    "## Testing",
    "## Deployment",
    "## Adding a project",
    "## Known limitations",
  ]) {
    expect(readme).toContain(heading);
  }

  expect(readme).not.toMatch(/\]\((?:\.?\/)?(?:docs\/|\.claude\/)/);
});

test("README includes a mermaid architecture diagram", async () => {
  const readme = await readFile("README.md", "utf8");
  const mermaidBlocks = parseFences(readme).filter((fence) => fence.lang === "mermaid");

  expect(mermaidBlocks.length).toBeGreaterThanOrEqual(1);
  expect(mermaidBlocks.some((fence) => /^\s*flowchart\b/m.test(fence.body))).toBe(true);
});

test("every fenced command in README is run by CI or is the local static server", async () => {
  const [readme, workflow] = await Promise.all([
    readFile("README.md", "utf8"),
    readFile(".github/workflows/ci.yml", "utf8"),
  ]);
  const allowed = ciCommands(workflow);
  const commandBlocks = parseFences(readme).filter((fence) => fence.lang !== "mermaid");
  const commands = commandBlocks.flatMap((fence) =>
    fence.body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== ""),
  );

  expect(commands).toContain("npm run build");
  expect(commands).toContain("node scripts/serve.ts");

  for (const command of commands) {
    expect(allowed.has(command), `unexpected fenced command in README.md: ${command}`).toBe(true);
  }
});
