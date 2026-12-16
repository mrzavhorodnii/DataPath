// Швидкий запуск Python-коду в Pyodide з даними ShopFlow: echo "код" | node scripts/lib/pycheck.mjs
import fs from "node:fs";
import path from "node:path";
import { loadPyodide } from "pyodide";

const ROOT = process.cwd();
const worker = fs.readFileSync(path.join(ROOT, "public/workers/python.worker.js"), "utf8");
const version = worker.match(/PYODIDE_VERSION = "([^"]+)"/)[1];
const helpers = worker.match(/const HELPERS = `([\s\S]*?)`;\n\nasync function ensureRuntime/)[1].replace(/\\\\/g, "\\");
const py = await loadPyodide({
  indexURL: path.join(ROOT, "node_modules", "pyodide") + "/",
  packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
  packageCacheDir: path.join(ROOT, "node_modules", ".cache", "pyodide-packages"),
});
py.FS.mkdirTree("/data");
await py.loadPackage(["pandas", "numpy", "matplotlib"]);
for (const t of ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"]) {
  py.FS.writeFile(`/data/${t}.csv`, fs.readFileSync(path.join(ROOT, "public/datasets/shopflow", `${t}.csv`)));
}
await py.runPythonAsync(helpers);
const code = fs.readFileSync(0, "utf8");
await py.loadPackagesFromImports(code);
const runner = py.globals.get("run_code");
const out = JSON.parse(runner("q", code, ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"], null, 30));
if (out.stdout) console.log(out.stdout);
if (out.error) console.log("ПОМИЛКА:", out.error.traceback || out.error.message);
if (out.value) console.log(JSON.stringify(out.value.kind === "table" ? { cols: out.value.columns, rows: out.value.rows.slice(0, 12), n: out.value.totalRows } : out.value).slice(0, 1500));
