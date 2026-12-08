import { diffLines, diffWordsWithSpace, type ChangeObject } from "diff";

export type TokenKind = "same" | "add" | "del";
export type Token = { text: string; kind: TokenKind };
export type Row = { kind: TokenKind; tokens: Token[] };
export type Block =
  | { kind: "same"; lines: string[] }
  | { kind: "change"; del: Row[]; add: Row[] };

export type DiffStats = { linesAdded: number; linesRemoved: number; wordsChanged: number };

const withNewline = (s: string) => (s.endsWith("\n") ? s : s + "\n");
export const wordCount = (s: string) => (s.match(/\S+/g) ?? []).length;

function splitLines(text: string): string[] {
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Split a token stream into rows at newlines, keeping each token's kind. */
function tokensToRows(tokens: Token[], rowKind: TokenKind): Row[] {
  const rows: Row[] = [{ kind: rowKind, tokens: [] }];
  for (const t of tokens) {
    const pieces = t.text.split("\n");
    pieces.forEach((piece, i) => {
      if (i > 0) rows.push({ kind: rowKind, tokens: [] });
      if (piece) rows[rows.length - 1].tokens.push({ text: piece, kind: t.kind });
    });
  }
  if (rows.length > 1 && rows[rows.length - 1].tokens.length === 0) rows.pop();
  return rows;
}

/** Word-level tokens for the two sides of a changed region. */
export function wordSides(before: string, after: string): { del: Token[]; add: Token[] } {
  const parts = diffWordsWithSpace(before, after);
  return {
    del: parts.filter((p) => !p.added).map((p) => ({ text: p.value, kind: p.removed ? "del" : "same" })),
    add: parts.filter((p) => !p.removed).map((p) => ({ text: p.value, kind: p.added ? "add" : "same" })),
  };
}

/** Line diff with word highlights inside changed lines. */
export function lineDiff(before: string, after: string): Block[] {
  const parts: ChangeObject<string>[] = diffLines(withNewline(before), withNewline(after));
  const blocks: Block[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p.added && !p.removed) {
      blocks.push({ kind: "same", lines: splitLines(p.value) });
    } else if (p.removed && parts[i + 1]?.added) {
      const sides = wordSides(p.value, parts[i + 1].value);
      blocks.push({ kind: "change", del: tokensToRows(sides.del, "del"), add: tokensToRows(sides.add, "add") });
      i++;
    } else if (p.removed) {
      blocks.push({ kind: "change", del: tokensToRows([{ text: p.value, kind: "del" }], "del"), add: [] });
    } else {
      blocks.push({ kind: "change", del: [], add: tokensToRows([{ text: p.value, kind: "add" }], "add") });
    }
  }
  return blocks;
}

export function diffStats(before: string, after: string): DiffStats {
  let linesAdded = 0;
  let linesRemoved = 0;
  for (const p of diffLines(withNewline(before), withNewline(after))) {
    if (p.added) linesAdded += p.count ?? splitLines(p.value).length;
    if (p.removed) linesRemoved += p.count ?? splitLines(p.value).length;
  }
  let wordsChanged = 0;
  for (const p of diffWordsWithSpace(before, after)) if (p.added || p.removed) wordsChanged += wordCount(p.value);
  return { linesAdded, linesRemoved, wordsChanged };
}

export type EditShare = { aiWords: number; added: number; removed: number; share: number };

/**
 * Human edit share = (words added + words removed in the final vs the AI starting draft)
 *                    / (words in the AI starting draft + words added).
 * A text-change measure only, not proof of authorship.
 */
export function humanEditShare(aiDraft: string, final: string): EditShare {
  let added = 0;
  let removed = 0;
  for (const p of diffWordsWithSpace(aiDraft, final)) {
    if (p.added) added += wordCount(p.value);
    if (p.removed) removed += wordCount(p.value);
  }
  const aiWords = wordCount(aiDraft);
  const denom = aiWords + added;
  return { aiWords, added, removed, share: denom ? (added + removed) / denom : 0 };
}

/**
 * Entry kinds: diffs only run between entries of the same kind. Lyric drafts and revisions
 * are one kind; a video prompt, a video edit and a note are each their own kind (a prompt
 * followed by edit notes is not a revision of it, so a diff would be a wall of red and green).
 */
export function typeGroup(entryType: string): "lyric" | "video_prompt" | "video_edit" | "note" {
  if (entryType === "lyric_draft" || entryType === "lyric_revision") return "lyric";
  if (entryType === "video_prompt" || entryType === "video_edit") return entryType;
  return "note";
}

/**
 * The "AI starting draft → final" comparison is lyric-based:
 * start = first lyric entry labeled ai_starting_point, else the first lyric entry ("First entry");
 * final = the last lyric entry. With no lyric entries it falls back to all entries.
 */
export function pickComparison<T extends { seq: number; source_label: string; entry_type?: string }>(entries: T[]) {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  const lyric = sorted.filter((e) => !e.entry_type || typeGroup(e.entry_type) === "lyric");
  const pool = lyric.length ? lyric : sorted;
  const ai = pool.find((e) => e.source_label === "ai_starting_point");
  return {
    start: ai ?? pool[0],
    startLabel: ai ? "AI starting draft" : "First entry",
    final: pool[pool.length - 1],
    pool,
  };
}
