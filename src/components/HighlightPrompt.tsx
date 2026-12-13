import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../i18n/context";
import "./HighlightPrompt.css";

type Interval = [number, number];
type Props = {
  text: string;
  /** Attempt-qualified identity, e.g. `${session.id}:${q.id}`. */
  questionId: string;
};

// Exam remounts on navigation. Keep offsets in this page only.
const saved = new Map<string, Interval[]>();

export function HighlightPrompt({ text, questionId }: Props) {
  const id = JSON.stringify([questionId, text]);
  return <Prompt key={id} id={id} text={text} />;
}

function Prompt({ id, text }: { id: string; text: string }) {
  const en = useLanguage().language === "en";
  const prompt = useRef<HTMLSpanElement>(null);
  const [host] = useState(() => typeof document === "undefined" ? null : document.createElement("div"));
  const [marks, setMarks] = useState<Interval[]>(() => saved.get(id) ?? []);
  const [selection, select] = useState<Interval | null>(null);
  const [keyboard, setKeyboard] = useState(false);

  useLayoutEffect(() => {
    const root = prompt.current!;
    if (!host) return;
    const tools = host;
    (root.closest("h1") ?? root).after(tools);

    function readSelection() {
      const current = window.getSelection();
      const range = current?.rangeCount === 1 && current.getRangeAt(0);
      if (!range || !root.contains(range.commonAncestorContainer) || !range.toString().trim()) {
        if (!tools.contains(document.activeElement)) select(null);
        return;
      }
      const prefix = range.cloneRange();
      prefix.selectNodeContents(root);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      select([start, start + range.toString().length]);
    }
    document.addEventListener("selectionchange", readSelection);
    return () => {
      document.removeEventListener("selectionchange", readSelection);
      tools.remove();
    };
  }, [host]);

  function update(next: Interval[]) {
    if (next.length) saved.set(id, next);
    else saved.delete(id);
    setMarks(next);
    select(null);
    window.getSelection()?.removeAllRanges();
  }

  function edit(add: boolean) {
    if (!selection) return;
    const [start, end] = selection;
    const next: Interval[] = [];
    for (const [a, b] of marks) {
      if (a < start) next.push([a, Math.min(b, start)]);
      if (b > end) next.push([Math.max(a, end), b]);
    }
    if (add) next.push(selection);
    update(next.sort(([a], [b]) => a - b));
  }

  const parts = [];
  let cursor = 0;
  for (const [a, b] of marks) {
    parts.push(text.slice(cursor, a), <mark key={a}>{text.slice(a, b)}</mark>);
    cursor = b;
  }
  parts.push(text.slice(cursor));

  return (
    <>
      <span className="highlight-prompt" ref={prompt}>{parts}</span>
      {host && createPortal(
        <div className="highlight-tools" role="group" aria-label={en ? "Question highlights" : "Sorotan soal"}
          onMouseDown={(event) => {
            if (event.target instanceof HTMLButtonElement) event.preventDefault();
          }}>
          <button type="button" aria-expanded={keyboard} onClick={() => {
            select(null);
            setKeyboard(!keyboard);
          }}>{en ? "Select text" : "Pilih teks"}</button>
          {keyboard && (
            <textarea readOnly rows={4} value={text}
              aria-label={en ? "Select with Shift and arrow keys" : "Pilih dengan Shift dan tombol panah"}
              onSelect={({ currentTarget: field }) => {
                const { selectionStart: a, selectionEnd: b } = field;
                select(field.value.slice(a, b).trim() ? [a, b] : null);
              }} />
          )}
          <button type="button" disabled={!selection} onClick={() => edit(true)}>
            {en ? "Highlight" : "Sorot"}
          </button>
          <button type="button" disabled={!selection || !marks.some(([a, b]) => a < selection[1] && b > selection[0])}
            onClick={() => edit(false)}>{en ? "Remove" : "Hapus"}</button>
          {!!marks.length && <button type="button" onClick={() => update([])}>
            {en ? "Clear all" : "Hapus semua"}
          </button>}
        </div>, host)}
    </>
  );
}
