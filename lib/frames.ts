// Frame links: up to 3 https:// image URLs per entry, stored newline-separated.
// The database enforces the same rule (check constraint); this gives a friendly message first.
// Frame links are append-only but NOT covered by the hash chain.

export const MAX_FRAMES = 3;
export const MAX_URL = 500;
export const MAX_TOOL = 40;

export function parseFrameLinks(raw: string): { links: string[]; error: string | null } {
  const links = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (links.length > MAX_FRAMES) return { links, error: `Up to ${MAX_FRAMES} frame links, one per line.` };
  for (const l of links) {
    if (l.length > MAX_URL) return { links, error: `Each frame link must be under ${MAX_URL} characters.` };
    let u: URL;
    try {
      u = new URL(l);
    } catch {
      return { links, error: `Not a valid link: ${l.slice(0, 60)}` };
    }
    if (u.protocol !== "https:" || !/^https:\/\/[^\s<>"]+$/.test(l)) {
      return { links, error: "Frame links must start with https:// (no spaces)." };
    }
  }
  return { links, error: null };
}

/** Links to display; anything that isn't a plain https:// URL is dropped (defense in depth). */
export function frameLinksOf(stored: string | null | undefined): string[] {
  if (!stored) return [];
  return stored
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^https:\/\/[^\s<>"]+$/.test(l))
    .slice(0, MAX_FRAMES);
}
