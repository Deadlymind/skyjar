// Writes the list of all files into sw.js, so that the app also opens without a connection.
//   node tools/offline.mjs           writes the list
//   node tools/offline.mjs --check   says whether the list is right
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// These stay out: what only builders need, and pictures that only other websites show.
const skip = new Set(["tools", "test", "node_modules", "README.md", "404.html", "sw.js", "share.jpg", "site", "site.tar.gz", "site.sha256"]);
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
for (const file of files) { const data = readFileSync(path.join(root, file)); size += data.length; hash.update(file).update(data); }
const list = ["./", ...files.filter((file) => file !== "index.html")], page = path.join(root, "sw.js"), old = readFileSync(page, "utf8");
const fresh = old.replace(/^const version = .*$/m, `const version = "${hash.digest("hex").slice(0, 10)}";`).replace(/^const files = .*$/m, `const files = ${JSON.stringify(list)};`);
if (process.argv.includes("--check")) {
  if (fresh !== old) { console.log("sw.js is out of date: run node tools/offline.mjs"); process.exit(1); }
  console.log(`sw.js is right: ${list.length} files, ${Math.round(size / 1024)} KB`);
} else { writeFileSync(page, fresh); console.log(`${list.length} files, ${Math.round(size / 1024)} KB`); }
