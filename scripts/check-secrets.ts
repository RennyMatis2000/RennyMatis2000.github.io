import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { missingBin, runSecretlint, secretlintBin } from "./pre-commit.ts";

function listFiles(root: string): string[] {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  })
    .split("\0")
    .filter((file) => file !== "");
}

const ignoreFile = /(?:^|\/)\.secretlintignore/iu;

export function checkSecrets(root: string): string[] {
  const bin = secretlintBin(root);
  if (!existsSync(bin)) return [missingBin(bin)];
  const files = listFiles(root).filter((file) => {
    const path = join(root, file);
    return existsSync(path) && statSync(path).isFile();
  });
  const problems = files
    .filter((file) => ignoreFile.test(file))
    .map(
      (file) => `commit/secrets: ${file}: a .secretlintignore file would exempt a path from the secret scan; delete it`,
    );
  if (files.length === 0) return problems;
  return [...problems, ...runSecretlint(root, bin, root, files, "the files git tracks or lists")];
}

if (import.meta.main) {
  const problems = checkSecrets(process.cwd());
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
  else process.stdout.write("check-secrets: ok\n");
}
