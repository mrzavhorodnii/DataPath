/* Воркер Python-пісочниці: Pyodide (CPython у WebAssembly) у Web Worker.
 *
 * Рантайм і пакети (numpy, pandas, matplotlib, scipy…) підвантажуються з CDN jsDelivr під час першого запуску
 * і кешуються браузером. Кожна пісочниця отримує власний простір імен.
 *
 *   → { id, cmd: "run", sandboxId, code, datasets: [], capture?: "result", maxRows }
 *   → { id, cmd: "reset", sandboxId }
 *   ← { id, progress: { label, loaded, total } }
 *   ← { id, ok: true, stdout, value, figures, error, captured, elapsedMs }
 *   ← { id, fatal: "текст" }
 */
const PYODIDE_VERSION = "0.29.3";
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
// Шлях рахується від адреси самого воркера, тож працює і в корені сайту, і в підпапці GitHub Pages.
const DATA_BASE = new URL("../datasets/shopflow", self.location.href).href;

let pyodide = null;
let loading = null;
let queue = Promise.resolve();
const loadedTables = new Set();

function post(message) {
  self.postMessage(message);
}

/** Python-код помічників: запуск, форматування результату, графік, помилки. */
const HELPERS = `
import ast, base64, io, json, linecache, math, os, sys, traceback, datetime, contextlib, warnings

# У пісочниці графіки показуються картинкою після виконання, тому plt.show() нічого не робить — попередження зайве.
warnings.filterwarnings("ignore", message=".*FigureCanvasAgg is non-interactive.*")

os.environ["MPLBACKEND"] = "AGG"
FILENAME = "<ваш код>"
_NS = {}
_RAW = {}
DATE_COLS = {
    "users": ["registered_at"], "products": ["created_at"], "orders": ["ordered_at"],
    "events": ["event_ts"], "subscriptions": ["started_at", "ended_at"],
    "marketing_spend": ["date"], "ab_test_results": ["assigned_at"], "employees": ["hired_at"],
}

def _pd():
    return sys.modules.get("pandas")

def _jsonable(v):
    pd = _pd()
    np = sys.modules.get("numpy")
    if v is None:
        return None
    if pd is not None and v is pd.NaT:
        return None
    if isinstance(v, bool):
        return v
    if isinstance(v, int):
        return v
    if isinstance(v, float):
        if math.isnan(v):
            return None
        return v if math.isfinite(v) else str(v)
    if isinstance(v, str):
        return v
    if np is not None and isinstance(v, np.generic):
        return _jsonable(v.item())
    if isinstance(v, datetime.datetime):
        return v.isoformat(sep=" ")
    if isinstance(v, (datetime.date, datetime.time)):
        return v.isoformat()
    if isinstance(v, (set, frozenset)):
        return sorted((_jsonable(x) for x in v), key=lambda x: json.dumps(x, ensure_ascii=False, sort_keys=True))
    if np is not None and isinstance(v, np.ndarray):
        return _jsonable(v.tolist())
    if isinstance(v, (list, tuple)):
        return [_jsonable(x) for x in v]
    if isinstance(v, dict):
        return {str(k): _jsonable(x) for k, x in v.items()}
    return str(v)

def _col_name(c):
    return " / ".join(map(str, c)) if isinstance(c, tuple) else str(c)

def _table(df, max_rows, shape):
    cols = [_col_name(c) for c in df.columns]
    rows = [[_jsonable(x) for x in r] for r in df.head(max_rows).itertuples(index=False, name=None)]
    return {"kind": "table", "columns": cols, "rows": rows, "totalRows": int(len(df)), "shape": [int(shape[0]), int(shape[1])]}

def describe(v, max_rows=200):
    pd = _pd()
    if v is None:
        return None
    if pd is not None and isinstance(v, pd.DataFrame):
        t = v if isinstance(v.index, pd.RangeIndex) else v.reset_index()
        return _table(t, max_rows, v.shape)
    if pd is not None and isinstance(v, pd.Series):
        name = v.name if v.name is not None else 0
        t = v.to_frame(name=name).reset_index()
        return _table(t, max_rows, (v.shape[0], 1))
    if isinstance(v, (bool, int, float, str)) or (sys.modules.get("numpy") is not None and isinstance(v, sys.modules["numpy"].generic)):
        return {"kind": "scalar", "value": _jsonable(v), "text": repr(v)}
    if isinstance(v, (datetime.date, datetime.datetime)):
        return {"kind": "scalar", "value": _jsonable(v), "text": repr(v)}
    np = sys.modules.get("numpy")
    if isinstance(v, (list, tuple, set, frozenset, dict)) or (np is not None and isinstance(v, np.ndarray)):
        return {"kind": "repr", "text": repr(v), "json": _jsonable(v)}
    return {"kind": "repr", "text": repr(v)}

def _format_error(e, code):
    lines = code.splitlines()
    info = {"type": type(e).__name__, "message": str(e), "line": None, "traceback": ""}
    if isinstance(e, SyntaxError):
        info["line"] = e.lineno
        info["message"] = e.msg
        text = (e.text or "").rstrip("\\n")
        caret = (" " * ((e.offset or 1) - 1) + "^") if e.offset else ""
        info["traceback"] = f"  Рядок {e.lineno}\\n    {text.strip()}\\n" + (f"    {caret}\\n" if caret and text == text.strip() else "") + f"{type(e).__name__}: {e.msg}"
        return info
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == FILENAME]
    parts = []
    for f in frames:
        src = lines[f.lineno - 1].strip() if f.lineno and f.lineno <= len(lines) else ""
        where = "" if f.name == "<module>" else f", у {f.name}"
        parts.append(f"  Рядок {f.lineno}{where}\\n    {src}")
        info["line"] = f.lineno
    head = "Traceback (останній виклик унизу):\\n" if parts else ""
    info["traceback"] = head + "\\n".join(parts) + ("\\n" if parts else "") + f"{type(e).__name__}: {e}"
    return info

def _collect_figures():
    plt = sys.modules.get("matplotlib.pyplot")
    figures = []
    if plt is None:
        return figures
    for num in plt.get_fignums():
        fig = plt.figure(num)
        buf = io.BytesIO()
        fig.savefig(buf, format="png", dpi=110, bbox_inches="tight", facecolor="white")
        figures.append("data:image/png;base64," + base64.b64encode(buf.getvalue()).decode())
    plt.close("all")
    return figures

def _inject_datasets(ns, names):
    import pandas as pd  # пакет уже завантажено воркером, але модуль ще міг не імпортуватися
    for name in names:
        if name in ns:
            continue
        if name not in _RAW:
            _RAW[name] = pd.read_csv(f"/data/{name}.csv", parse_dates=DATE_COLS.get(name, []))
        ns[name] = _RAW[name].copy()

def run_code(sandbox_id, code, datasets, capture, max_rows):
    ns = _NS.setdefault(sandbox_id, {"__name__": "__main__"})
    if datasets:
        _inject_datasets(ns, datasets)
    linecache.cache[FILENAME] = (len(code), None, code.splitlines(True), FILENAME)
    buf = io.StringIO()
    out = {"value": None, "error": None, "captured": None}
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        try:
            tree = ast.parse(code, FILENAME, "exec")
            last = ast.Expression(tree.body.pop().value) if tree.body and isinstance(tree.body[-1], ast.Expr) else None
            exec(compile(tree, FILENAME, "exec"), ns)
            if last is not None:
                v = eval(compile(last, FILENAME, "eval"), ns)
                out["value"] = describe(v, max_rows)
            if capture:
                if capture not in ns:
                    out["error"] = {"type": "NameError", "message": f"name '{capture}' is not defined", "line": None, "traceback": "", "missingResult": True}
                else:
                    out["captured"] = describe(ns[capture], 20000)
        except BaseException as e:
            out["error"] = _format_error(e, code)
    out["stdout"] = buf.getvalue()
    try:
        out["figures"] = _collect_figures()
    except BaseException:
        out["figures"] = []
    return json.dumps(out, ensure_ascii=False)

def reset_namespace(sandbox_id):
    _NS.pop(sandbox_id, None)
`;

async function ensureRuntime(id) {
  if (pyodide) return pyodide;
  if (!loading) {
    loading = (async () => {
      post({ id, progress: { label: "Завантажую Python (перший запуск ~10 МБ)…", loaded: 0, total: 0 } });
      const { loadPyodide } = await import(/* webpackIgnore: true */ `${PYODIDE_BASE}pyodide.mjs`);
      const py = await loadPyodide({ indexURL: PYODIDE_BASE });
      py.FS.mkdirTree("/data");
      await py.runPythonAsync(HELPERS);
      pyodide = py;
      return py;
    })();
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

async function loadPackages(id, names) {
  const wanted = names.filter((n) => !pyodide.loadedPackages[n]);
  if (!wanted.length) return;
  post({ id, progress: { label: `Завантажую пакети: ${wanted.join(", ")}…`, loaded: 0, total: 0 } });
  await pyodide.loadPackage(wanted, { messageCallback: () => {}, errorCallback: (m) => console.warn(m) });
}

async function ensureDatasets(id, names) {
  const missing = names.filter((n) => !loadedTables.has(n));
  if (!missing.length) return;
  await loadPackages(id, ["pandas"]);
  for (const name of missing) {
    const label = `Завантажую таблицю ${name}…`;
    post({ id, progress: { label, loaded: 0, total: 0 } });
    const r = await fetch(`${DATA_BASE}/${name}.csv`);
    if (!r.ok) throw new Error(`Не вдалося завантажити таблицю ${name}: HTTP ${r.status}`);
    const total = Number(r.headers.get("content-length")) || 0;
    const reader = r.body.getReader();
    const chunks = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (total && received <= total) post({ id, progress: { label, loaded: received, total } });
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
    pyodide.FS.writeFile(`/data/${name}.csv`, bytes);
    loadedTables.add(name);
  }
}

async function run(msg) {
  const { id, sandboxId, code, datasets = [], capture = null, maxRows = 200 } = msg;
  await ensureRuntime(id);
  const started = performance.now();
  try {
    await pyodide.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: () => {} });
  } catch (e) {
    console.warn("loadPackagesFromImports:", e);
  }
  await ensureDatasets(id, datasets);
  post({ id, progress: { label: "Виконую…", loaded: 0, total: 0 } });
  const runner = pyodide.globals.get("run_code");
  let json;
  try {
    json = runner(sandboxId, code, datasets, capture, maxRows);
  } finally {
    runner.destroy();
  }
  post({ id, ok: true, ...JSON.parse(json), elapsedMs: performance.now() - started });
}

self.onmessage = (event) => {
  const msg = event.data;
  queue = queue
    .then(async () => {
      if (msg.cmd === "run") await run(msg);
      else if (msg.cmd === "reset") {
        if (pyodide) pyodide.globals.get("reset_namespace")(msg.sandboxId);
        post({ id: msg.id, ok: true });
      }
    })
    .catch((e) => post({ id: msg.id, fatal: String((e && e.message) || e) }));
};

post({ ready: true });
