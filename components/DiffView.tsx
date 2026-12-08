"use client";

import { useState } from "react";
import { lineDiff, type Row, type Token } from "@/lib/diff";

const TOKEN = {
  same: "",
  add: "rounded-sm bg-green-300/80 text-green-950 dark:bg-green-600/60 dark:text-white",
  del: "rounded-sm bg-red-300/80 text-red-950 line-through decoration-red-700/60 dark:bg-red-600/60 dark:text-white",
};
const ROW = {
  same: "",
  add: "bg-green-50 dark:bg-green-950/40 border-l-2 border-green-500",
  del: "bg-red-50 dark:bg-red-950/40 border-l-2 border-red-500",
};

export function Tokens({ tokens }: { tokens: Token[] }) {
  return (
    <>
      {tokens.map((t, i) =>
        t.kind === "same" ? <span key={i}>{t.text}</span> : <mark key={i} className={`diff-${t.kind} ${TOKEN[t.kind]}`}>{t.text}</mark>,
      )}
    </>
  );
}

function DiffRow({ row }: { row: Row }) {
  const sign = row.kind === "add" ? "+" : row.kind === "del" ? "−" : " ";
  return (
    <div className={`diff-row-${row.kind} flex gap-2 px-2 ${ROW[row.kind]}`}>
      <span className="w-3 shrink-0 select-none opacity-60">{sign}</span>
      <span className="min-w-0 whitespace-pre-wrap break-words">
        {row.tokens.length ? <Tokens tokens={row.tokens} /> : " "}
      </span>
    </div>
  );
}

function SameLines({ lines, context }: { lines: string[]; context: number }) {
  const [expanded, setExpanded] = useState(false);
  const tooMany = lines.length > context * 2 + 1;
  const shown = !tooMany || expanded ? lines : [...lines.slice(0, context), null, ...lines.slice(-context)];
  return (
    <>
      {shown.map((l, i) =>
        l === null ? (
          <div key={i}>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="block w-full px-2 py-0.5 text-left text-xs opacity-60 hover:opacity-100 print:hidden"
            >
              ⋯ {lines.length - context * 2} unchanged lines (show)
            </button>
            <span className="hidden px-2 text-xs italic print:block">⋯ {lines.length - context * 2} unchanged lines</span>
          </div>
        ) : (
          <DiffRow key={i} row={{ kind: "same", tokens: [{ text: l, kind: "same" }] }} />
        ),
      )}
    </>
  );
}

/** Line-level diff (green added, red removed) with word-level highlights inside changed lines. */
export function DiffView({ before, after, context = 2 }: { before: string; after: string; context?: number }) {
  const blocks = lineDiff(before, after);
  return (
    <div className="diff overflow-hidden rounded-md border border-black/10 py-1 font-mono text-[13px] leading-relaxed dark:border-white/15">
      {blocks.map((b, i) =>
        b.kind === "same" ? (
          <SameLines key={i} lines={b.lines} context={context} />
        ) : (
          <div key={i}>
            {b.del.map((r, j) => (
              <DiffRow key={`d${j}`} row={r} />
            ))}
            {b.add.map((r, j) => (
              <DiffRow key={`a${j}`} row={r} />
            ))}
          </div>
        ),
      )}
    </div>
  );
}
