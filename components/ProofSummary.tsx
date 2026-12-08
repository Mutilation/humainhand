import { SourceBadge } from "@/components/SourceBadge";
import { humanEditShare, pickComparison } from "@/lib/diff";

type E = { seq: number; source_label: string; content: string; created_at: string };

function span(fromIso: string, toIso: string) {
  const ms = Math.max(0, new Date(toIso).getTime() - new Date(fromIso).getTime());
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"}`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"}`;
  const d = Math.round(h / 24);
  return `${d} days`;
}

export function ProofSummary({ entries }: { entries: E[] }) {
  if (entries.length === 0) return null;
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  const { start, startLabel, final } = pickComparison(sorted);
  const share = humanEditShare(start.content, final.content);
  const count = (v: string) => sorted.filter((e) => e.source_label === v).length;
  const showShare = sorted.length > 1 && start.seq !== final.seq;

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
        <p className="opacity-80">
          Time span: {span(sorted[0].created_at, sorted[sorted.length - 1].created_at)} (first to last logged entry)
        </p>
      </div>
    </section>
  );
}
