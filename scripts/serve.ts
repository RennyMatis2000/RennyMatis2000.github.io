import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";

const root = resolve(process.argv[2] ?? "out");
const port = Number(process.argv[3] ?? process.env.PORT ?? "4173");

const contentTypes: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
};

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

const compressible: ReadonlySet<string> = new Set([".html", ".js", ".css", ".json", ".txt", ".svg"]);

export function acceptsGzip(header: string): boolean {
  let wildcard = false;
  for (const part of header.split(",")) {
    const [name = "", ...parameters] = part.split(";");
    const token = name.trim().toLowerCase();
    if (token !== "gzip" && token !== "*") continue;
    const quality = parameters
      .map((parameter) => /^\s*q\s*=\s*(\d+(?:\.\d*)?|\.\d+)\s*$/iu.exec(parameter)?.[1])
      .find((value) => value !== undefined);
    const weight = quality === undefined ? 1 : Number(quality);
    if (token === "gzip") return weight > 0;
    wildcard = weight > 0;
  }
  return wildcard;
}

function send(req: IncomingMessage, res: ServerResponse, status: number, path: string): void {
  const type = contentTypes[extname(path)] ?? "application/octet-stream";
  const gzip = compressible.has(extname(path)) && acceptsGzip(String(req.headers["accept-encoding"] ?? ""));
  res.writeHead(status, {
    "content-type": type,
    vary: "Accept-Encoding",
    ...(gzip && { "content-encoding": "gzip" }),
  });
  const file = createReadStream(path);
  file.on("error", () => {
    res.end();
  });
  if (gzip) file.pipe(createGzip()).pipe(res);
  else file.pipe(res);
}

async function notFound(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const page = join(root, "404.html");
  if (await isFile(page)) {
    send(req, res, 404, page);
    return;
  }
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("Not found");
}

function badRequest(res: ServerResponse): void {
  res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
  res.end("Bad request");
}

function parseUrl(target: string): URL | undefined {
  if (!target.startsWith("/") || target.startsWith("//")) return undefined;
  try {
    return new URL(`http://localhost${target}`);
  } catch {
    return undefined;
  }
}

export function handle(req: IncomingMessage, res: ServerResponse): void {
  void (async () => {
    const url = parseUrl(req.url ?? "/");
    if (url === undefined) {
      badRequest(res);
      return;
    }
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      badRequest(res);
      return;
    }
    if (pathname.includes("\0")) {
      badRequest(res);
      return;
    }
    const target = normalize(join(root, pathname));
    if (target !== root && !target.startsWith(root + sep)) {
      await notFound(req, res);
      return;
    }
    if (pathname.endsWith("/")) {
      const index = join(target, "index.html");
      if (await isFile(index)) {
        send(req, res, 200, index);
        return;
      }
      await notFound(req, res);
      return;
    }
    if (await isFile(target)) {
      send(req, res, 200, target);
      return;
    }
    if (await isDirectory(target)) {
      res.writeHead(301, { location: `${url.pathname}/${url.search}` });
      res.end();
      return;
    }
    await notFound(req, res);
  })().catch(() => {
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Server error");
  });
}

if (import.meta.main) {
  createServer(handle).listen(port, "127.0.0.1", () => {
    process.stdout.write(`Serving ${root} at http://127.0.0.1:${port}/\n`);
  });
}
