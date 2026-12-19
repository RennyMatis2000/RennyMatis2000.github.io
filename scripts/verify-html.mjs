import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../dist/", import.meta.url);
const file = "Renny-Matis-Portfolio.html";
const expected = "780102b1333b9ec2e5c4760b2f964163d4696b93181554e283b52586d560eee7";
assert.deepEqual(readdirSync(dir), [file], "Expected only the standalone HTML file in dist/");
const bytes = readFileSync(new URL(file, dir));
const hash = createHash("sha256").update(bytes).digest("hex");
process.stdout.write(`${file} (${bytes.length} bytes) ${hash}\n`);
assert.equal(
  hash,
  expected,
  "The HTML differs from the 19 December 2026 build. Intentional source edits will change the digest.",
);
process.stdout.write("The SHA-256 matches the 19 December 2026 build.\n");
