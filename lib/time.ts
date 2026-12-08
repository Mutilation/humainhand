// Display helpers for the server-set created_at. Display zone is Pacific Time (Cody is in
// California), always labeled "PT". UTC stays available (hover / hash table). Nothing here is
// hashed: the chain uses lib/chain.ts canonicalTimestamp().

export const DISPLAY_TZ = "America/Los_Angeles";

const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: DISPLAY_TZ, month: "short", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: DISPLAY_TZ, hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: DISPLAY_TZ,
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: DISPLAY_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** "Dec 10, 2026 · 3:42 PM PT" */
export function formatPT(iso: string) {
  const d = new Date(iso);
  return `${dateFmt.format(d)} · ${timeFmt.format(d)} PT`;
}

/** "2026-12-10 23:42:05.123 UTC" (for hover titles and the hash table) */
export function formatUtc(iso: string) {
  return new Date(iso).toISOString().replace("T", " ").replace(/\.(\d{3})Z$/, ".$1 UTC");
}

/** Calendar day in PT, "2026-12-10" */
export function dayKeyPT(iso: string) {
  return keyFmt.format(new Date(iso));
}

/** "Thu, Dec 10, 2026" → "Thu Dec 10, 2026" */
export function dayLabelPT(iso: string) {
  return dayFmt.format(new Date(iso)).replace(",", "");
}

/** Whole calendar days between two PT day keys. */
export function daysBetween(fromKey: string, toKey: string) {
  const a = Date.UTC(+fromKey.slice(0, 4), +fromKey.slice(5, 7) - 1, +fromKey.slice(8, 10));
  const b = Date.UTC(+toKey.slice(0, 4), +toKey.slice(5, 7) - 1, +toKey.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Time since the previous entry: "+2 days 4 h", "+3 h 5 min", "+35 min", "+40 s". */
export function sinceLabel(fromIso: string, toIso: string) {
  const s = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 1000));
  if (s < 60) return `+${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `+${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `+${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
  const d = Math.floor(h / 24);
  return `+${plural(d, "day")}${h % 24 ? ` ${h % 24} h` : ""}`;
}

/** Span from first to last entry: "3 days, 5 hours", "4 hours, 12 minutes", "18 minutes", "under 1 minute". */
export function spanLabel(fromIso: string, toIso: string) {
  const s = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 1000));
  if (s < 60) return "under 1 minute";
  const m = Math.floor(s / 60);
  if (m < 60) return plural(m, "minute");
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${plural(h, "hour")}, ${plural(m % 60, "minute")}` : plural(h, "hour");
  const d = Math.floor(h / 24);
  return h % 24 ? `${plural(d, "day")}, ${plural(h % 24, "hour")}` : plural(d, "day");
}
