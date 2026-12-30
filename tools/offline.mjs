// Writes the list of all files into sw.js, so that the app also opens without a connection.
//   node tools/offline.mjs           writes the list
//   node tools/offline.mjs --check   says whether the list is right
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// These stay out: what only builders need, and pictures that only other websites show.
const skip = new Set(["tools", "test", "node_modules", "README.md", "sw.js", "share.jpg", "social", "site", "checks", "site.tar.gz", "site.sha256"]);
const files = [];
(function walk(folder) {
  for (const name of readdirSync(path.join(root, folder)).sort()) {
    if (name.startsWith(".") || (!folder && skip.has(name)) || /\.(md|LICENSE\.txt|OFL\.txt)$/i.test(name)) continue;
    const file = folder ? `${folder}/${name}` : name;
    statSync(path.join(root, file)).isDirectory() ? walk(file) : files.push(file);
  }
})("");
const hash = createHash("sha256");
let size = 0;
for (const file of files) {
  const data = readFileSync(path.join(root, file))
  size += data.length
  const text = /\.(?:m?js|css|json|svg|webmanifest|html)$/.test(file)
  hash.update(file).update(text ? data.toString('utf8').replaceAll('\r\n', '\n') : data)
}
const list = files.filter(file => !file.startsWith('locales/') && !/(^|\/)index\.html$|(^|\/)404\.html$/.test(file)).map(file => '/' + file)
const page = path.join(root, 'sw.js'), old = readFileSync(page, 'utf8').replaceAll('\r\n', '\n')
const body = old.slice(old.indexOf("// 'cacheName'"))
const version = hash.update(body).digest("hex").slice(0, 10)
const fresh = "const prefix='skyjar-';\nconst cacheName=prefix+'" + version + "';\nconst files=" + JSON.stringify(list) + ";\n" + body
if (process.argv.includes("--check")) {
  if (fresh !== old) { console.log("sw.js is out of date: run node tools/offline.mjs"); process.exit(1); }
  console.log(`sw.js is right: ${list.length} files, ${Math.round(size / 1024)} KB`);
} else { writeFileSync(page, fresh); console.log(`${list.length} files, ${Math.round(size / 1024)} KB`); }
