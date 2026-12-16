"use client";

import { useEffect, useRef } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentLess, indentMore } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { PostgreSQL, sql } from "@codemirror/lang-sql";
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

export type EditorLanguage = "sql" | "python";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: EditorLanguage;
  /** Ctrl/⌘ + Enter. */
  onRun?: () => void;
  ariaLabel: string;
  /** Таблиця → стовпці для автодоповнення SQL. */
  schema?: Record<string, string[]>;
  minLines?: number;
  maxLines?: number;
}

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.controlKeyword, t.definitionKeyword], color: "var(--syn-keyword)" },
  { tag: [t.string, t.special(t.string)], color: "var(--syn-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--syn-number)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--syn-comment)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.standard(t.name)], color: "var(--syn-function)" },
  { tag: [t.typeName, t.className, t.definition(t.variableName)], color: "var(--syn-type)" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "var(--syn-operator)" },
]);

function editorTheme(minLines: number, maxLines: number) {
  const line = 1.65 * 14;
  return EditorView.theme({
    "&": { backgroundColor: "var(--surface-2)", color: "var(--fg)", fontSize: "14px", borderRadius: "0.75rem" },
    "&.cm-focused": { outline: "2px solid var(--accent)", outlineOffset: "2px" },
    ".cm-scroller": { fontFamily: "var(--font-jetbrains), ui-monospace, monospace", lineHeight: "1.65", maxHeight: `${maxLines * line + 16}px`, overflow: "auto" },
    // Мінімальну висоту задаємо самому вмісту, щоб клік по порожньому місцю під текстом ставив фокус у редактор.
    ".cm-content": { padding: "8px 0", caretColor: "var(--fg)", minHeight: `${minLines * line + 16}px` },
    ".cm-line": { padding: "0 12px" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--fg)" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "color-mix(in oklab, var(--accent) 28%, transparent)" },
    ".cm-activeLine": { backgroundColor: "color-mix(in oklab, var(--fg) 5%, transparent)" },
    ".cm-gutters": { backgroundColor: "transparent", color: "var(--muted)", border: "none", minHeight: `${minLines * line + 16}px` },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--fg)" },
    ".cm-matchingBracket": { backgroundColor: "color-mix(in oklab, var(--accent) 22%, transparent)", outline: "none" },
    ".cm-tooltip": { backgroundColor: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)", borderRadius: "0.5rem", overflow: "hidden" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "var(--accent-soft)", color: "var(--fg)" },
    ".cm-completionIcon": { display: "none" },
  });
}

/**
 * Редактор коду на CodeMirror 6.
 * Tab вставляє відступ; щоб вийти з редактора з клавіатури, натисніть Esc, а потім Tab.
 */
export function CodeEditor({ value, onChange, language, onRun, ariaLabel, schema, minLines = 4, maxLines = 22 }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const callbacks = useRef({ onChange, onRun });
  callbacks.current = { onChange, onRun };
  const languageSlot = useRef(new Compartment());

  const languageExtension = (): Extension =>
    language === "sql" ? sql({ dialect: PostgreSQL, schema, upperCaseKeywords: true }) : python();

  useEffect(() => {
    if (!host.current) return;
    let escaped = false;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({ icons: false }),
        syntaxHighlighting(highlight),
        languageSlot.current.of(languageExtension()),
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              callbacks.current.onRun?.();
              return true;
            },
          },
          { key: "Escape", run: () => ((escaped = true), false) },
          { key: "Tab", run: (v) => (escaped ? ((escaped = false), false) : indentMore(v)) },
          { key: "Shift-Tab", run: (v) => (escaped ? ((escaped = false), false) : indentLess(v)) },
          ...closeBracketsKeymap,
          ...completionKeymap,
          ...historyKeymap,
          ...defaultKeymap,
        ]),
        EditorView.domEventHandlers({
          keydown: (e) => {
            if (e.key !== "Escape" && e.key !== "Tab") escaped = false;
            return false;
          },
        }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) callbacks.current.onChange(u.state.doc.toString());
        }),
        EditorView.contentAttributes.of({ "aria-label": ariaLabel, spellcheck: "false", autocorrect: "off", autocapitalize: "off" }),
        editorTheme(minLines, maxLines),
      ],
    });
    view.current = new EditorView({ state, parent: host.current });
    return () => {
      view.current?.destroy();
      view.current = null;
    };
    // Редактор створюється один раз; значення синхронізуються ефектами нижче.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Зовнішня зміна тексту (скидання, підстановка розв’язку).
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  // Схема для автодоповнення.
  useEffect(() => {
    view.current?.dispatch({ effects: languageSlot.current.reconfigure(languageExtension()) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema, language]);

  return <div ref={host} className="not-prose overflow-hidden rounded-xl border border-border" />;
}
