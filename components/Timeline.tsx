"use client";

import { useState } from "react";
import { Comparison } from "@/components/Comparison";
import { DiffView } from "@/components/DiffView";
import { FrameLinks, ToolTag } from "@/components/FrameLinks";
import { Hash } from "@/components/Hash";
import { SourceBadge } from "@/components/SourceBadge";
import { diffStats, pickComparison, typeGroup } from "@/lib/diff";
import { entryTypeLabel } from "@/lib/labels";
import { dayKeyPT, dayLabelPT, daysBetween, formatPT, formatUtc, sinceLabel } from "@/lib/time";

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
  tool?: string | null;
  frame_links?: string | null;
};

function PlainContent({ text, columns = false }: { text: string; columns?: boolean }) {
  return (
    <div
      className={`first-entry rounded-md border border-black/10 p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words dark:border-white/15 ${columns ? "print:columns-2 print:gap-6" : ""}`}
    >
      {text}
    </div>
  );
}

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  const { start, startLabel, final, pool } = pickComparison(sorted);
  const [finalSeq, setFinalSeq] = useState<number | null>(null);
  if (sorted.length === 0) return <p className="opacity-60">No entries yet.</p>;
  const chosenFinal = pool.find((e) => e.seq === finalSeq) ?? final;
  const firstDay = dayKeyPT(sorted[0].created_at);

  return (
    <div>
      {pool.length > 1 && chosenFinal.seq !== start.seq && (
        <Comparison
          start={start}
          startLabel={startLabel}
          final={chosenFinal}
          finalOptions={pool.filter((e) => e.seq > start.seq)}
          onPickFinal={setFinalSeq}
        />
      )}

      <ol className="relative ml-3 border-l-2 border-black/15 dark:border-white/20">
        {sorted.map((e, i) => {
          const prev = i > 0 ? sorted[i - 1] : null;
          const day = dayKeyPT(e.created_at);
          const newDay = !prev || dayKeyPT(prev.created_at) !== day;
          const sameKind = prev && typeGroup(prev.entry_type) === typeGroup(e.entry_type);
          const stats = prev && sameKind ? diffStats(prev.content, e.content) : null;
          return (
            <li key={e.seq} className="entry relative mb-8 pl-6">
              {newDay && (
                <h3 className="day-heading -ml-6 mb-3 bg-background pl-6 text-sm font-semibold">
                  Day {daysBetween(firstDay, day) + 1} · {dayLabelPT(e.created_at)}
                </h3>
              )}
              <span className="absolute -left-[9px] mt-1.5 h-4 w-4 rounded-full border-2 border-background bg-foreground" />
              <div className="entry-head mb-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-mono font-semibold">#{e.seq}</span>
                <span className="rounded bg-black/5 px-2 py-0.5 font-medium dark:bg-white/10">{entryTypeLabel(e.entry_type)}</span>
                <SourceBadge value={e.source_label} />
                <ToolTag tool={e.tool} />
              </div>
              <p className="mb-2 text-xs opacity-80">
                <time dateTime={e.created_at} title={formatUtc(e.created_at)}>
                  {formatPT(e.created_at)}
                </time>
                {prev && <span className="opacity-80"> · {sinceLabel(prev.created_at, e.created_at)} since #{prev.seq}</span>}
              </p>
              {e.note && <p className="mb-2 text-sm italic opacity-75">Note: {e.note}</p>}
              {prev && stats ? (
                <>
                  <p className="mb-1 text-xs opacity-70">
                    Changes from #{prev.seq}: +{stats.linesAdded} lines / −{stats.linesRemoved} lines /{" "}
                    {stats.wordsChanged} words changed
                  </p>
                  <DiffView before={prev.content} after={e.content} />
                </>
              ) : prev ? (
                <>
                  <p className="mb-1 text-xs opacity-70">Different kind of entry from #{prev.seq}, no diff.</p>
                  <PlainContent text={e.content} />
                </>
              ) : (
                <PlainContent text={e.content} columns />
              )}
              <FrameLinks value={e.frame_links} />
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
