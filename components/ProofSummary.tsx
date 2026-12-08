import { SourceBadge } from "@/components/SourceBadge";
import { humanEditShare, pickComparison } from "@/lib/diff";
import { formatPT, spanLabel } from "@/lib/time";

type E = { seq: number; source_label: string; content: string; created_at: string; entry_type?: string };

export function ProofSummary({ entries }: { entries: E[] }) {
  if (entries.length === 0) return null;
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  const { start, startLabel, final, pool } = pickComparison(sorted);
  const share = humanEditShare(start.content, final.content);
  const count = (v: string) => sorted.filter((e) => e.source_label === v).length;
  const showShare = pool.length > 1 && start.seq !== final.seq;
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  return (
    <section className="summary mb-8 grid gap-4 rounded-lg border border-black/10 p-4 sm:grid-cols-2 dark:border-white/15">
      {showShare && (
        <div>
          <p className="text-sm opacity-70">Human edit share</p>
          <p className="text-4xl font-semibold">{(share.share * 100).toFixed(1)}%</p>
          <p className="mt-1 text-xs opacity-70">
            Share of the final text that differs from the {startLabel === "AI starting draft" ? "AI starting draft" : "first entry"}{" "}
            (#{start.seq} → #{final.seq}: {share.added} words added, {share.removed} removed, {share.aiWords} words in the
            starting text). A text-change measure, not proof of authorship.
          </p>
        </div>
      )}
      <div className="text-sm">
        <p className="mb-1">
          <span className="font-semibold">{sorted.length}</span> {sorted.length === 1 ? "entry" : "entries"}
        </p>
        <ul className="mb-2 space-y-1">
          {(["human", "ai_starting_point", "mixed"] as const).map((v) => (
            <li key={v} className="flex items-center gap-2">
              <SourceBadge value={v} /> <span className="font-mono">{count(v)}</span>
            </li>
          ))}
        </ul>
        <p>
          <span className="opacity-70">Time span: </span>
          <span className="font-medium">{sorted.length === 1 ? "1 entry" : spanLabel(first.created_at, last.created_at)}</span>
        </p>
        <p className="text-xs opacity-80">First logged {formatPT(first.created_at)}</p>
        {sorted.length > 1 && <p className="text-xs opacity-80">Last logged {formatPT(last.created_at)}</p>}
      </div>
    </section>
  );
}
