"use client";

import { DiffView, Tokens } from "@/components/DiffView";
import { SourceBadge } from "@/components/SourceBadge";
import { diffStats, wordSides } from "@/lib/diff";
import { entryTypeLabel } from "@/lib/labels";

type E = { seq: number; entry_type: string; source_label: string; content: string };

/** Pinned "AI starting draft → final": side by side on desktop, stacked on mobile. */
export function Comparison({
  start,
  startLabel,
  final,
  finalOptions,
  onPickFinal,
}: {
  start: E;
  startLabel: string;
  final: E;
  finalOptions?: E[];
  onPickFinal?: (seq: number) => void;
}) {
  const sides = wordSides(start.content, final.content);
  const s = diffStats(start.content, final.content);
  const pane = "min-w-0 rounded-md border border-black/10 p-3 dark:border-white/15";
  return (
    <section className="comparison mb-8 rounded-lg border-2 border-black/15 p-4 dark:border-white/20">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          {startLabel} → final
        </h3>
        {finalOptions && onPickFinal && finalOptions.length > 1 && (
          <label className="flex items-center gap-2 text-sm print:hidden">
            Final:
            <select
              value={final.seq}
              onChange={(e) => onPickFinal(Number(e.target.value))}
              className="rounded border border-black/20 bg-transparent px-2 py-1 dark:border-white/25"
            >
              {finalOptions.map((o) => (
                <option key={o.seq} value={o.seq} className="text-black">
                  #{o.seq} {entryTypeLabel(o.entry_type)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="mb-3 text-xs opacity-70">
        +{s.linesAdded} lines / −{s.linesRemoved} lines / {s.wordsChanged} words changed. Human changes are
        highlighted: <mark className="diff-del rounded-sm bg-red-300/80 px-1 line-through dark:bg-red-600/60">removed</mark>{" "}
        <mark className="diff-add rounded-sm bg-green-300/80 px-1 dark:bg-green-600/60">added</mark>
      </p>
      {/* Print: one highlighted line diff instead of two full columns (far fewer pages). */}
      <div className="hidden print:block">
        <p className="mb-1 text-xs">
          #{start.seq} {startLabel} → #{final.seq} final (unchanged lines collapsed):
        </p>
        <DiffView before={start.content} after={final.content} />
      </div>
      <div className="grid gap-3 md:grid-cols-2 print:hidden">
        <div className={pane}>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono font-semibold">#{start.seq}</span>
            <span className="opacity-70">{startLabel}</span>
            <SourceBadge value={start.source_label} />
          </div>
          <div className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed">
            <Tokens tokens={sides.del} />
          </div>
        </div>
        <div className={pane}>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono font-semibold">#{final.seq}</span>
            <span className="opacity-70">Final</span>
            <SourceBadge value={final.source_label} />
          </div>
          <div className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed">
            <Tokens tokens={sides.add} />
          </div>
        </div>
      </div>
    </section>
  );
}
