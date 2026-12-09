"use client";

import { publicBackend } from "./backend";
import { buildProofExport, type ExportEntry, type ProofExport } from "./proofExport";

const COLS =
  "seq, entry_type, source_label, tool, content, note, frame_links, created_at, content_hash, prev_hash, chain_hash";
export const SLUG_RE = /^[0-9a-f]{12}$/;

/**
 * Builds the JSON export of a published project, reading only the signed-out views
 * (public_projects / public_entries) the proof page uses. Unpublished or unknown slugs throw.
 */
export async function loadPublicExport(slug: string, origin: string): Promise<ProofExport> {
  if (!SLUG_RE.test(slug)) throw new Error("That isn't a proof link. A proof slug is 12 characters, like 8bcf353b434e.");
  const db = publicBackend();
  const p = await db.from("public_projects").select("public_slug, title, created_at").eq("public_slug", slug).maybeSingle();
  if (p.error) throw new Error("Couldn't load this proof. Please try again.");
  if (!p.data) throw new Error("No published proof with that link. It may be wrong, or the owner unpublished it.");
  const e = await db.from("public_entries").select(COLS).eq("public_slug", slug).order("seq", { ascending: true });
  if (e.error) throw new Error("Couldn't load the entries. Please try again.");
  return buildProofExport(p.data as { public_slug: string; title: string; created_at: string }, e.data as ExportEntry[], origin);
}

/** Accepts a bare slug or any URL ending in /p/<slug>. */
export function slugFromInput(input: string): string {
  const s = input.trim();
  const m = s.match(/\/p\/([0-9a-f]{12})\b/) ?? s.match(/^([0-9a-f]{12})$/);
  return m ? m[1] : s;
}
