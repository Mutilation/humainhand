import { sourceLabel } from "@/lib/labels";

// One color per source label, used everywhere (project page, proof page, print).
export const SOURCE_STYLES: Record<string, string> = {
  human: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-700",
  ai_starting_point: "bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-900/40 dark:text-violet-200 dark:border-violet-700",
  mixed: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700",
};

export function SourceBadge({ value }: { value: string }) {
  return (
    <span className={`badge inline-block rounded border px-2 py-0.5 text-xs font-medium ${SOURCE_STYLES[value] ?? ""}`}>
      {sourceLabel(value)}
    </span>
  );
}
