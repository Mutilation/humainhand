"use client";

import { useState } from "react";
import { Comparison } from "@/components/Comparison";
import { DiffView } from "@/components/DiffView";
import { Hash, formatUtc } from "@/components/Hash";
import { SourceBadge } from "@/components/SourceBadge";
import { diffStats, pickComparison } from "@/lib/diff";
import { entryTypeLabel } from "@/lib/labels";

export type TimelineEntry = {
  seq: number;
  entry_type: string;
  source_label: string;
  content: string;
  note: string | null;
  created_at: string;
  content_hash: string;
  prev_hash: string;
  chain_hash: string;
};

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  const { start, startLabel, final } = pickComparison(sorted);
  const [finalSeq, setFinalSeq] = useState<number | null>(null);
  if (sorted.length === 0) return <p className="opacity-60">No entries yet.</p>;
  const chosenFinal = sorted.find((e) => e.seq === finalSeq) ?? final;

  return (
    <div>
      {sorted.length > 1 && chosenFinal.seq !== start.seq && (
        <Comparison
          start={start}
          startLabel={startLabel}
          final={chosenFinal}
          finalOptions={sorted.filter((e) => e.seq > start.seq)}
          onPickFinal={setFinalSeq}
        />
      )}

      <ol className="relative ml-3 border-l-2 border-black/15 dark:border-white/20">
        {sorted.map((e, i) => {
          const prev = i > 0 ? sorted[i - 1] : null;
          const stats = prev ? diffStats(prev.content, e.content) : null;
          return (
            <li key={e.seq} className="entry relative mb-8 pl-6">
              <span className="absolute -left-[9px] top-1.5 h-4 w-4 rounded-full border-2 border-background bg-foreground" />
              <div className="entry-head mb-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-mono font-semibold">#{e.seq}</span>
                <span className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">{entryTypeLabel(e.entry_type)}</span>
                <SourceBadge value={e.source_label} />
                <span className="font-mono text-xs opacity-70">{formatUtc(e.created_at)}</span>
              </div>
              {e.note && <p className="mb-2 text-sm italic opacity-75">Note: {e.note}</p>}
              {prev && stats ? (
                <>
                  <p className="mb-1 text-xs opacity-70">
                    Changes from #{prev.seq}: +{stats.linesAdded} lines / −{stats.linesRemoved} lines /{" "}
                    {stats.wordsChanged} words changed
                  </p>
                  <DiffView before={prev.content} after={e.content} />
                </>
              ) : (
                <div className="first-entry rounded-md border border-black/10 p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words dark:border-white/15 print:columns-2 print:gap-6">
                  {e.content}
                </div>
              )}
              <div className="mt-2 flex flex-col gap-0.5 text-xs sm:flex-row sm:gap-4">
                <Hash label="content" value={e.content_hash} />
                <Hash label="chain" value={e.chain_hash} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
