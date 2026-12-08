/**
 * HumAInHand hash-chain recipe: the single place the browser (and tests) reproduce it.
 * It must match the database trigger public.entries_before_insert()
 * (migrations/20261208210825_create_projects_and_entries.sql) exactly:
 *
 *   content_hash = hex( SHA-256( UTF-8(content) ) )
 *   prev_hash    = previous entry's chain_hash in the project, or "0" x 64 for seq 1
 *   chain_hash   = hex( SHA-256( UTF-8( prev_hash + content_hash + ts ) ) )
 *
 *   ts = created_at in UTC as  YYYY-MM-DDTHH:MM:SS.ffffffZ
 *        (always 6 fractional digits, literal "T" and "Z"; Postgres
 *         to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
 *
 * Concatenation is plain string joining with no separator. Hex is lowercase.
 *
 * The Data API returns created_at as Postgres text, e.g. "2026-12-08T21:29:54.391267+00:00".
 * Postgres drops trailing zeros in the fraction (".39" means .390000), omits it entirely
 * when it is zero, and may use another UTC offset. canonicalTimestamp() handles all three.
 */

export const GENESIS_HASH = "0".repeat(64);

export type ChainEntry = {
  seq: number;
  content: string;
  created_at: string;
  content_hash: string;
  prev_hash: string;
  chain_hash: string;
};

export type EntryCheck = { seq: number; ok: boolean; reasons: string[] };
export type ChainResult = {
  ok: boolean;
  count: number;
  brokenAt: number | null;
  entries: EntryCheck[];
};

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** Turn a Postgres/PostgREST timestamptz string into the exact string the trigger hashed. */
export function canonicalTimestamp(value: string): string {
  const m = value
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}(?::?\d{2})?)?$/);
  if (!m) throw new Error(`Unrecognized timestamp format: ${value}`);
  const [, y, mo, d, h, mi, s, frac = "", tz = "Z"] = m;
  let offsetMin = 0;
  if (tz !== "Z") {
    const sign = tz[0] === "-" ? -1 : 1;
    const digits = tz.slice(1).replace(":", "");
    offsetMin = sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4) || "0"));
  }
  // Whole seconds through Date (UTC math), microseconds carried as text so no precision is lost.
  const ms = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) - offsetMin * 60_000;
  const t = new Date(ms);
  const date = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  const time = `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`;
  return `${date}T${time}.${frac.padEnd(6, "0")}Z`;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function computeChainHash(prevHash: string, contentHash: string, createdAt: string) {
  return sha256Hex(prevHash + contentHash + canonicalTimestamp(createdAt));
}

/** Recompute every hash in seq order and report per-entry and overall results. */
export async function verifyChain(input: ChainEntry[]): Promise<ChainResult> {
  const entries = [...input].sort((a, b) => a.seq - b.seq);
  const checks: EntryCheck[] = [];
  let expectedPrev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const reasons: string[] = [];
    if (e.seq !== i + 1) reasons.push(`seq gap (expected #${i + 1})`);
    const contentHash = await sha256Hex(e.content);
    if (contentHash !== e.content_hash) reasons.push("content hash mismatch");
    if (e.prev_hash !== expectedPrev) reasons.push("prev_hash mismatch");
    let chainHash = "";
    try {
      chainHash = await computeChainHash(e.prev_hash, e.content_hash, e.created_at);
    } catch (err) {
      reasons.push(err instanceof Error ? err.message : "bad timestamp");
    }
    if (chainHash && chainHash !== e.chain_hash) reasons.push("chain hash mismatch");
    checks.push({ seq: e.seq, ok: reasons.length === 0, reasons });
    expectedPrev = e.chain_hash;
  }
  const firstBad = checks.find((c) => !c.ok);
  return { ok: !firstBad, count: entries.length, brokenAt: firstBad ? firstBad.seq : null, entries: checks };
}
