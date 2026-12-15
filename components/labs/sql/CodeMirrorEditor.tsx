"use client";

import { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { sql, SQLite } from "@codemirror/lang-sql";
import { tags } from "@lezer/highlight";

// Loaded lazily (next/dynamic) and only in the SQL Lab. The editor is a plain text input for the
// user's own SQL: nothing typed here is ever executed as JavaScript or inserted as HTML.
// Tab is deliberately NOT bound, so keyboard users can leave the editor (no focus trap).

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--color-accent)", fontWeight: "600" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--color-pass)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--color-accent-hover)" },
  {
    tag: [tags.lineComment, tags.blockComment],
    color: "var(--color-text-muted)",
    fontStyle: "italic",
  },
  { tag: tags.operator, color: "var(--color-text-secondary)" },
]);

const theme = EditorView.theme({
  "&": {
    backgroundColor: "var(--color-bg-surface)",
    color: "var(--color-text-primary)",
    fontSize: "0.875rem",
    border: "1px solid var(--color-border)",
    borderRadius: "0.375rem",
  },
  "&.cm-focused": { outline: "2px solid var(--color-accent)", outlineOffset: "2px" },
  ".cm-scroller": { fontFamily: "var(--font-geist-mono), monospace", minHeight: "9rem" },
  ".cm-content": { caretColor: "var(--color-accent)", padding: "0.5rem 0" },
  ".cm-gutters": {
    backgroundColor: "var(--color-bg-surface)",
    color: "var(--color-text-muted)",
    border: "none",
  },
  ".cm-cursor": { borderLeftColor: "var(--color-accent)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "var(--color-accent-dim)",
  },
});

type Props = {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  inputId: string;
  label: string;
  readOnly?: boolean;
};

export default function CodeMirrorEditor({
  value,
  onChange,
  onRun,
  inputId,
  label,
  readOnly,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  // Latest callbacks without recreating the editor on every render.
  const callbacks = useRef({ onChange, onRun });
  callbacks.current = { onChange, onRun };

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          sql({ dialect: SQLite }),
          syntaxHighlighting(highlight),
          theme,
          EditorView.lineWrapping,
          EditorState.readOnly.of(Boolean(readOnly)),
          EditorView.contentAttributes.of({
            id: inputId,
            "aria-label": label,
            spellcheck: "false",
          }),
          keymap.of([
            {
              key: "Mod-Enter",
              run: () => {
                callbacks.current.onRun();
                return true;
              },
            },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) callbacks.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // The editor is created once per mount; `value` is synced by the effect below.
  }, [inputId, label, readOnly]);

  // External changes (exercise switch, "Vrátit dotaz") replace the document.
  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} data-testid="sql-editor-cm" />;
}
