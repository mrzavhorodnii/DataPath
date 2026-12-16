"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Sheet, a1, columnName, expandRange, type CellRef, type CellValue } from "@/lib/excel/engine";
import { cn } from "@/lib/utils";

export type CellFormat = "percent" | "money" | "int" | "fixed2" | "date";

export interface ExcelGridProps {
  sheet: Sheet;
  /** Змінюється після кожної правки, щоб сітка перемалювалася. */
  version: number;
  /** Чи можна редагувати клітинку. За замовчуванням — будь-яку. */
  isEditable?: (ref: CellRef) => boolean;
  /** Клітинки, які треба підсвітити як «місце для відповіді». */
  answerCells?: Set<string>;
  formats?: Record<string, CellFormat>;
  showLinks: boolean;
  onChange: () => void;
  ariaLabel: string;
}

const key = (r: CellRef) => `${r.col},${r.row}`;
/**
 * Формули й дроби — в англійському записі (крапка в дробах), розряди відокремлюються вузьким пробілом, а дати показуються як
 * «день.місяць.рік»: так цифри в сітці збігаються з текстом уроків.
 */
const num = (v: number, o: Intl.NumberFormatOptions) => v.toLocaleString("en-US", o).replace(/,/g, "\u202F");

function formatNumber(v: number, fmt: CellFormat | undefined): string {
  const opts = (digits: number): Intl.NumberFormatOptions => ({ minimumFractionDigits: digits, maximumFractionDigits: digits });
  switch (fmt) {
    case "percent":
      return `${num(v * 100, opts(1))}%`;
    case "money":
      return `${num(v, opts(2))} ₴`;
    case "int":
      return num(v, opts(0));
    case "fixed2":
      return num(v, { ...opts(2), useGrouping: false });
    case "date": {
      // Дата в Excel — число днів від 30.12.1899 (так само рахує HyperFormula).
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      return `${dd}.${mm}.${d.getUTCFullYear()}`;
    }
    default: {
      return String(Number(v.toPrecision(10)));
    }
  }
}

function display(value: CellValue, fmt: CellFormat | undefined): { text: string; align: "left" | "right" | "center"; error: boolean } {
  if (value === null) return { text: "", align: "left", error: false };
  if (typeof value === "object") return { text: value.error, align: "center", error: true };
  if (typeof value === "number") return { text: formatNumber(value, fmt), align: "right", error: false };
  if (typeof value === "boolean") return { text: value ? "TRUE" : "FALSE", align: "center", error: false };
  return { text: value, align: "left", error: false };
}

export function ExcelGrid({ sheet, version, isEditable = () => true, answerCells, formats, showLinks, onChange, ariaLabel }: ExcelGridProps) {
  const [sel, setSel] = useState<CellRef>({ col: 0, row: 0 });
  const [draft, setDraft] = useState<string | null>(null);
  /** Де триває редагування: у самій клітинці чи в рядку формул (тоді поле в клітинці не створюємо, щоб не забрати в неї фокус). */
  const [editor, setEditor] = useState<"cell" | "bar">("cell");
  const root = useRef<HTMLTableElement>(null);
  const cellInput = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);

  const { rows, cols } = sheet;

  const formatMap = useMemo(() => {
    const map = new Map<string, CellFormat>();
    for (const [range, fmt] of Object.entries(formats ?? {})) for (const c of expandRange(range)) map.set(key(c), fmt);
    return map;
  }, [formats]);

  const links = useMemo(() => {
    void version;
    const precedents = new Set(sheet.precedents(sel).map(key));
    const dependents = showLinks ? new Set(sheet.dependents(sel).map(key)) : new Set<string>();
    return { precedents, dependents };
  }, [sheet, sel, version, showLinks]);

  const rawDisplay = (ref: CellRef) => sheet.raw(ref);
  const editable = isEditable(sel);

  useEffect(() => {
    if (draft !== null && editor === "cell") cellInput.current?.focus();
  }, [draft === null]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Переходить у режим редагування й одразу переводить фокус у поле клітинки. Синхронно — інакше при швидкому наборі
   * (або вставленні) символи після першого йдуть у таблицю і губляться.
   */
  const beginEdit = (text: string) => {
    flushSync(() => {
      setEditor("cell");
      setDraft(text);
    });
    const input = cellInput.current;
    if (input) {
      input.focus();
      input.setSelectionRange(text.length, text.length);
    }
  };

  const move = (dc: number, dr: number) =>
    setSel((s) => ({ col: Math.min(cols - 1, Math.max(0, s.col + dc)), row: Math.min(rows - 1, Math.max(0, s.row + dr)) }));

  /**
   * Зберігає правку. `refocus` — повернути фокус на сітку (після Enter/Tab); при втраті фокуса (клік в інше місце)
   * цього робити не можна, інакше ми відберемо фокус у того, куди користувач щойно клікнув.
   */
  const commit = (dc: number, dr: number, refocus = true) => {
    if (draft !== null && editable) {
      const next = draft;
      if (next !== sheet.raw(sel)) {
        sheet.set(sel, next);
        onChange();
      }
    }
    flushSync(() => setDraft(null));
    move(dc, dr);
    if (refocus) root.current?.focus();
  };

  const cancelEdit = () => {
    cancelled.current = true;
    flushSync(() => setDraft(null));
    root.current?.focus();
  };

  const onGridKey = (e: KeyboardEvent) => {
    if (draft !== null) return;
    const mod = e.ctrlKey || e.metaKey || e.altKey;
    switch (e.key) {
      case "ArrowUp": e.preventDefault(); return move(0, -1);
      case "ArrowDown": e.preventDefault(); return move(0, 1);
      case "ArrowLeft": e.preventDefault(); return move(-1, 0);
      case "ArrowRight": e.preventDefault(); return move(1, 0);
      case "Tab": {
        const atEdge = e.shiftKey ? sel.col === 0 && sel.row === 0 : sel.col === cols - 1 && sel.row === rows - 1;
        if (atEdge) return;
        e.preventDefault();
        return e.shiftKey ? move(-1, 0) : move(1, 0);
      }
      case "Enter":
      case "F2":
        e.preventDefault();
        if (editable) beginEdit(rawDisplay(sel));
        return;
      case "Delete":
      case "Backspace":
        e.preventDefault();
        if (editable && sheet.raw(sel) !== "") {
          sheet.set(sel, "");
          onChange();
        }
        return;
      default:
        if (!mod && e.key.length === 1 && editable) {
          e.preventDefault();
          beginEdit(e.key);
        }
    }
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit(0, e.shiftKey ? -1 : 1);
    } else if (e.key === "Tab") {
      e.preventDefault();
      commit(e.shiftKey ? -1 : 1, 0);
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  };

  const selectedLabel = a1(sel);
  const barValue = draft !== null ? draft : rawDisplay(sel);

  return (
    <div>
      {/* Рядок формул */}
      <div className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1.5 font-mono text-sm">
        <span className="w-14 shrink-0 rounded bg-surface-2 px-2 py-0.5 text-center text-xs font-semibold" aria-label="Вибрана клітинка">
          {selectedLabel}
        </span>
        <span className="text-muted" aria-hidden="true">
          fx
        </span>
        <input
          value={barValue}
          readOnly={!editable}
          aria-label={`Формула клітинки ${selectedLabel}`}
          onFocus={() => {
            if (editable && draft === null) {
              setEditor("bar");
              setDraft(rawDisplay(sel));
            }
          }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onInputKey}
          onBlur={() => {
            if (draft !== null && !cancelled.current) commit(0, 0, false);
            cancelled.current = false;
          }}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent outline-none"
        />
      </div>

      <div className="max-h-[26rem] overflow-auto rounded-xl border border-border bg-surface focus-within:ring-2 focus-within:ring-[var(--accent)]">
        <table
          ref={root}
          role="grid"
          tabIndex={0}
          aria-label={ariaLabel}
          aria-rowcount={rows}
          aria-colcount={cols}
          onKeyDown={onGridKey}
          className="border-collapse text-sm outline-none"
        >
          <thead className="sticky top-0 z-10">
            <tr role="row">
              <th className="w-10 border-b border-r border-border bg-surface-2">
                <span className="sr-only">Рядки</span>
              </th>
              {Array.from({ length: cols }, (_, c) => (
                <th key={c} scope="col" className={cn("min-w-[6.5rem] border-b border-r border-border bg-surface-2 px-2 py-1 text-xs font-medium", c === sel.col ? "text-accent" : "text-muted")}>
                  {columnName(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r} role="row">
                <th scope="row" className={cn("sticky left-0 border-b border-r border-border bg-surface-2 px-2 text-center text-xs font-medium", r === sel.row ? "text-accent" : "text-muted")}>
                  {r + 1}
                </th>
                {Array.from({ length: cols }, (_, c) => {
                  const ref = { col: c, row: r };
                  const k = key(ref);
                  const isSel = c === sel.col && r === sel.row;
                  const d = display(sheet.value(ref), formatMap.get(k));
                  const isAnswer = answerCells?.has(k);
                  const editing = isSel && draft !== null && editor === "cell";
                  return (
                    <td
                      key={c}
                      role="gridcell"
                      aria-selected={isSel}
                      aria-readonly={!isEditable(ref)}
                      onMouseDown={(e) => {
                        if (editing) return;
                        e.preventDefault();
                        if (draft !== null) commit(0, 0, false);
                        setSel(ref);
                        root.current?.focus();
                      }}
                      onDoubleClick={() => isEditable(ref) && beginEdit(sheet.raw(ref))}
                      className={cn(
                        "relative h-8 max-w-[14rem] cursor-cell truncate whitespace-nowrap border-b border-r border-border px-2 tabular-nums",
                        d.align === "right" && "text-right",
                        d.align === "center" && "text-center",
                        d.error && "font-medium text-red-600 dark:text-red-400",
                        isAnswer && "bg-accent-soft",
                        links.precedents.has(k) && "bg-sky-500/20",
                        links.dependents.has(k) && "bg-orange-500/20",
                        isSel && "outline outline-2 -outline-offset-1 outline-[var(--accent)]",
                      )}
                    >
                      {editing ? (
                        <input
                          ref={cellInput}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={onInputKey}
                          onBlur={() => {
                            if (!cancelled.current) commit(0, 0, false);
                            cancelled.current = false;
                          }}
                          spellCheck={false}
                          aria-label={`Редагування клітинки ${a1(ref)}`}
                          className="absolute inset-0 w-full bg-surface px-2 font-mono text-sm outline-none"
                        />
                      ) : isSel && draft !== null ? (
                        draft
                      ) : (
                        d.text
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        Стрілки — переміщення, Enter або F2 — редагування, Esc — скасування.
        {showLinks && (
          <>
            {" "}
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5">блакитним</span> — клітинки, від яких залежить вибрана,{" "}
            <span className="rounded bg-orange-500/20 px-1.5 py-0.5">помаранчевим</span> — клітинки, які залежать від неї.
          </>
        )}
      </p>
    </div>
  );
}
