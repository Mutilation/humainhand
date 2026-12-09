/**
 * JSON export of a published project's chain ("humainhand-proof", format_version 1).
 * Only fields the public proof page already shows. Built in the browser from the public views.
 * Timestamps are written in the exact canonical form the hash uses (lib/chain.ts canonicalTimestamp).
 */
import { canonicalTimestamp, type ChainEntry } from "./chain.ts";

export const DISCLAIMER =
  "HumAInHand records what was logged and when, using server timestamps and a hash chain. It does not by itself prove who wrote the content.";

/** Plain-text copy of the recipe in lib/chain.ts, so a stranger can recompute every hash. */
export const HASH_RECIPE = [
  "Process entries in seq order (1, 2, 3, ...). All strings are UTF-8. Hex output is lowercase. Concatenation has no separator.",
  "content_hash = hex(SHA-256(content))",
  "prev_hash = chain_hash of the previous entry; for seq 1 it is 64 zeros (\"0000...0000\").",
  "chain_hash = hex(SHA-256(prev_hash + content_hash + created_at))",
  "created_at is used exactly as written in this file: UTC, YYYY-MM-DDTHH:MM:SS.ffffffZ (always 6 fractional digits, literal T and Z).",
  "The chain is intact when every content_hash, prev_hash and chain_hash matches the recomputed value.",
].join("\n");

export type ExportEntry = {
  seq: number;
  entry_type: string;
  source_label: string;
  tool: string | null;
  content: string;
  note: string | null;
  frame_links: string | null;
  created_at: string;
  content_hash: string;
  prev_hash: string;
  chain_hash: string;
};

export type ProofExport = {
  format: "humainhand-proof";
  format_version: 1;
  project: { title: string; public_slug: string; proof_url: string; created_at: string };
  exported_at: string;
  entries: ExportEntry[];
  hash_recipe: string;
  disclaimer: string;
};

type InProject = { title: string; public_slug: string; created_at: string };
type InEntry = Omit<ExportEntry, "tool" | "note" | "frame_links"> & {
  tool?: string | null;
  note?: string | null;
  frame_links?: string | null;
};

export function buildProofExport(project: InProject, entries: InEntry[], origin: string): ProofExport {
  return {
    format: "humainhand-proof",
    format_version: 1,
    project: {
      title: project.title,
      public_slug: project.public_slug,
      proof_url: `${origin}/p/${project.public_slug}`,
      created_at: canonicalTimestamp(project.created_at),
    },
    exported_at: new Date().toISOString(),
    entries: [...entries]
      .sort((a, b) => a.seq - b.seq)
      .map((e) => ({
        seq: e.seq,
        entry_type: e.entry_type,
        source_label: e.source_label,
        tool: e.tool ?? null,
        content: e.content,
        note: e.note ?? null,
        frame_links: e.frame_links ?? null,
        created_at: canonicalTimestamp(e.created_at),
        content_hash: e.content_hash,
        prev_hash: e.prev_hash,
        chain_hash: e.chain_hash,
      })),
    hash_recipe: HASH_RECIPE,
    disclaimer: DISCLAIMER,
  };
}

export function exportFilename(title: string, slug: string) {
  const name = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `humainhand-${name ? `${name}-` : ""}${slug}.json`;
}

/** Read a pasted/dropped export. Throws a plain-English error if it isn't one. */
export function parseProofExport(text: string): { title: string; proofUrl: string; entries: ExportEntry[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That isn't valid JSON.");
  }
  const d = data as Partial<ProofExport>;
  if (!d || d.format !== "humainhand-proof") throw new Error("That isn't a HumAInHand proof export (format is not \"humainhand-proof\").");
  if (d.format_version !== 1) throw new Error(`Unsupported format_version: ${String(d.format_version)}.`);
  if (!Array.isArray(d.entries)) throw new Error("The file has no entries list.");
  const fields = ["content", "created_at", "content_hash", "prev_hash", "chain_hash"] as const;
  d.entries.forEach((e, i) => {
    if (!e || typeof e.seq !== "number") throw new Error(`Entry ${i + 1} has no seq number.`);
    for (const f of fields) {
      if (typeof e[f] !== "string") throw new Error(`Entry #${e.seq} is missing "${f}".`);
    }
  });
  return { title: String(d.project?.title ?? ""), proofUrl: String(d.project?.proof_url ?? ""), entries: d.entries };
}

export const toChain = (entries: ExportEntry[]): ChainEntry[] =>
  entries.map(({ seq, content, created_at, content_hash, prev_hash, chain_hash }) => ({
    seq, content, created_at, content_hash, prev_hash, chain_hash,
  }));
