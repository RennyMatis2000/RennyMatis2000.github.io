import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../dist/", import.meta.url);
const file = "Renny-Matis-Portfolio.html";
const expected = "0a4f86a38c56c8d817a2d436b10a2a9f9767d011124813de2143a45633b4e07d";
assert.deepEqual(readdirSync(dir), [file], "Expected only the standalone HTML file in dist/");
const bytes = readFileSync(new URL(file, dir));
const hash = createHash("sha256").update(bytes).digest("hex");
process.stdout.write(`${file} (${bytes.length} bytes) ${hash}\n`);
assert.equal(
  hash,
  expected,
  "The HTML differs from the 21 December 2026 build. Intentional source edits will change the digest.",
);
process.stdout.write("The SHA-256 matches the 21 December 2026 build.\n");
