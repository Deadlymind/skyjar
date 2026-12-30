// A tiny web server for this folder, only for this computer: node tools/serve.mjs [port]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), port = Number(process.argv[2] ?? 4424);
const kinds = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8", webmanifest: "application/manifest+json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp", ico: "image/x-icon", woff2: "font/woff2", txt: "text/plain; charset=utf-8", xml: "application/xml; charset=utf-8", mp4: "video/mp4", webm: "video/webm", wav: "audio/wav", mp3: "audio/mpeg", bin: "application/octet-stream" };

createServer(async (request, response) => {
  const send = (status, body, type) => { response.writeHead(status, { "content-type": type, "cache-control": "no-store" }); response.end(body); };
  let file = path.join(root, decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  if (!file.startsWith(root)) return send(403, "No", "text/plain");
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    send(200, await readFile(file), kinds[path.extname(file).slice(1)] ?? "application/octet-stream");
  } catch {
    send(404, await readFile(path.join(root, "404.html")).catch(() => "Not found"), kinds.html);
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
