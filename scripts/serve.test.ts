import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const project = fileURLToPath(new URL("..", import.meta.url));
const port = 4188;
let root = "";
let server: ChildProcess | undefined;

type Reply = { readonly status: number; readonly encoding: string };

function fetchPath(path: string, headers: Readonly<Record<string, string>> = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const call = request({ host: "127.0.0.1", port, path, headers }, (response) => {
      response.resume();
      response.on("end", () =>
        resolve({
          status: response.statusCode ?? 0,
          encoding: String(response.headers["content-encoding"] ?? "identity"),
        }),
      );
    });
    call.on("error", reject);
    call.end();
  });
}

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "serve-"));
  writeFileSync(join(root, "index.html"), "<!doctype html><title>Home</title>\n");
  writeFileSync(join(root, "404.html"), "<!doctype html><title>Not found</title>\n");
  const started = spawn(process.execPath, [join(project, "scripts", "serve.ts"), root], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server = started;
  await new Promise<void>((resolve, reject) => {
    started.stdout?.on("data", (chunk: Buffer) => {
      if (chunk.toString("utf8").includes("Serving")) resolve();
    });
    started.on("error", reject);
    started.on("exit", (code) => reject(new Error(`serve.ts exited with ${String(code)}`)));
  });
}, 30_000);

afterAll(() => {
  server?.kill();
  rmSync(root, { recursive: true, force: true });
});

describe("the preview server", () => {
  test("answers a path that will not parse and keeps serving", async () => {
    for (const path of ["//", "/%E0%A4%A", "/%", "//../", "/a%zz/"]) {
      const reply = await fetchPath(path);
      expect([400, 404], `${path} answered ${reply.status}`).toContain(reply.status);
    }
    expect(await fetchPath("/")).toEqual({ status: 200, encoding: "identity" });
  }, 30_000);

  test.each([
    ["gzip;q=0", "identity"],
    ["*;q=0", "identity"],
    ["gzip", "gzip"],
    ["br, *;q=0.5", "gzip"],
  ])(
    "sends %s as %s",
    async (header, encoding) => {
      expect(await fetchPath("/", { "accept-encoding": header })).toEqual({ status: 200, encoding });
    },
    30_000,
  );
});
