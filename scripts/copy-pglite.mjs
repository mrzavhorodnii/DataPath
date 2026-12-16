// Копіює браузерну збірку PGlite в public/pglite: воркер SQL-пісочниці завантажує її напряму,
// минаючи бандлер (так wasm і data-файли завжди лежать поруч із index.js).
import fs from "node:fs";
import path from "node:path";

const src = path.join(process.cwd(), "node_modules", "@electric-sql", "pglite", "dist");
const dest = path.join(process.cwd(), "public", "pglite");

if (!fs.existsSync(src)) {
  console.warn("[copy-pglite] пакет @electric-sql/pglite не встановлено — пропускаю");
  process.exit(0);
}
fs.mkdirSync(dest, { recursive: true });
const wanted = fs.readdirSync(src).filter((f) => f === "index.js" || /^chunk-.*\.js$/.test(f) || ["pglite.wasm", "pglite.data", "initdb.wasm"].includes(f));
let bytes = 0;
for (const f of wanted) {
  const to = path.join(dest, f);
  if (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(path.join(src, f)).size) fs.copyFileSync(path.join(src, f), to);
  bytes += fs.statSync(to).size;
}
console.log(`[copy-pglite] ${wanted.length} файлів, ${(bytes / 1024 / 1024).toFixed(1)} МБ → public/pglite`);
