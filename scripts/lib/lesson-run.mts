/**
 * Запускає всі Python-фрагменти уроку (і, за потреби, будь-який .py-файл) у Pyodide і друкує результати —
 * щоб звіряти числа в тексті з реальним виводом.
 *
 *   node --import tsx scripts/lib/lesson-run.mts content/statistics/01-x.mdx [номер рядка фрагмента]
 *   node --import tsx scripts/lib/lesson-run.mts --py файл.py
 *   node --import tsx scripts/lib/lesson-run.mts --ex data/exercises/st-4-4.json
 */
import fs from "node:fs";
import path from "node:path";
import { extractSandboxes } from "./mdx-extract.ts";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const worker = fs.readFileSync(path.join(ROOT, "public/workers/python.worker.js"), "utf8");
const version = worker.match(/PYODIDE_VERSION = "([^"]+)"/)![1];
const helpers = worker.match(/const HELPERS = `([\s\S]*?)`;\n\nasync function ensureRuntime/)![1].replace(/\\\\/g, "\\");
const { loadPyodide } = await import("pyodide");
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
const runner = py.globals.get("run_code");

async function run(id: string, code: string, datasets: string[]) {
  await py.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: () => {} });
  return JSON.parse(runner(id, code, datasets, null, 15)) as { stdout: string; error: { traceback: string; message: string } | null; value: { kind: string; text?: string; columns?: string[]; rows?: unknown[][]; totalRows?: number } | null; figures: string[] };
}

function show(label: string, r: Awaited<ReturnType<typeof run>>) {
  console.log(`\n=== ${label} ===`);
  if (r.stdout) console.log(r.stdout.trimEnd());
  if (r.value) {
    if (r.value.kind === "table") console.log(JSON.stringify({ cols: r.value.columns, rows: r.value.rows?.slice(0, 8), n: r.value.totalRows }));
    else console.log("→", r.value.text);
  }
  if (r.figures.length) console.log(`[графіків: ${r.figures.length}]`);
  if (r.error) console.log("ПОМИЛКА:", r.error.traceback || r.error.message);
}

if (args[0] === "--ex") {
  // друкує результат (result) еталонних розв’язків завдань з data/exercises/<файл>.json
  const list = JSON.parse(fs.readFileSync(args[1], "utf8")) as { id: string; solution: string; datasets?: string[]; type: string }[];
  for (const ex of list) {
    if (ex.type !== "python") continue;
    await py.loadPackagesFromImports(ex.solution, { messageCallback: () => {}, errorCallback: () => {} });
    const out = JSON.parse(runner(`ex:${ex.id}`, ex.solution, ex.datasets ?? [], "result", 15));
    console.log(`${ex.id}:`, out.error ? "ПОМИЛКА " + out.error.message : JSON.stringify(out.captured?.kind === "table" ? out.captured.rows : out.captured?.json ?? out.captured?.value));
  }
} else if (args[0] === "--py") {
  const code = fs.readFileSync(args[1], "utf8");
  const all = ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"];
  show(args[1], await run("py", code, all));
} else {
  const src = fs.readFileSync(args[0], "utf8");
  const only = args[1] ? Number(args[1]) : null;
  for (const snip of extractSandboxes(src)) {
    if (snip.kind !== "PythonSandbox") continue;
    if (only && snip.line !== only) continue;
    show(`рядок ${snip.line}${snip.expectError ? " (очікується помилка)" : ""}`, await run(`l${snip.line}`, snip.code, snip.datasets));
  }
}
