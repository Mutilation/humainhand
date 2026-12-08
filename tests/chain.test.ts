// Unit tests for lib/chain.ts. Run: npm test   (Node 24 runs TypeScript directly)
// Builds a chain in memory with the same recipe as the database trigger, then tampers
// with a COPY of an entry. Nothing here touches the database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { GENESIS_HASH, canonicalTimestamp, verifyChain, type ChainEntry } from "../lib/chain.ts";

// Independent reference implementation (Node crypto, not Web Crypto).
const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

function buildChain(items: { content: string; created_at: string; ts: string }[]): ChainEntry[] {
  let prev = GENESIS_HASH;
  return items.map((it, i) => {
    const content_hash = sha(it.content);
    const chain_hash = sha(prev + content_hash + it.ts);
    const e = { seq: i + 1, content: it.content, created_at: it.created_at, content_hash, prev_hash: prev, chain_hash };
    prev = chain_hash;
    return e;
  });
}

const chain = buildChain([
  { content: "[Verse 1]\nWoke up in a world", created_at: "2026-12-08T21:29:54.391267+00:00", ts: "2026-12-08T21:29:54.391267Z" },
  { content: "revision ✍️ ünïcode", created_at: "2026-12-08T21:29:55.39+00:00", ts: "2026-12-08T21:29:55.390000Z" },
  { content: "a note", created_at: "2026-12-08 16:29:56-05", ts: "2026-12-08T21:29:56.000000Z" },
]);

test("canonicalTimestamp normalizes Postgres formats", () => {
  assert.equal(canonicalTimestamp("2026-12-08T21:29:54.391267+00:00"), "2026-12-08T21:29:54.391267Z");
  assert.equal(canonicalTimestamp("2026-12-08T21:29:54.39+00:00"), "2026-12-08T21:29:54.390000Z");
  assert.equal(canonicalTimestamp("2026-12-08T21:29:54+00:00"), "2026-12-08T21:29:54.000000Z");
  assert.equal(canonicalTimestamp("2026-12-08 23:59:59.5+02:00"), "2026-12-08T21:59:59.500000Z");
  assert.equal(canonicalTimestamp("2026-12-31T19:00:00.000001-05:00"), "2027-01-01T00:00:00.000001Z");
  assert.equal(canonicalTimestamp("2026-12-08T21:29:54.391267Z"), "2026-12-08T21:29:54.391267Z");
});

test("an intact chain verifies", async () => {
  const r = await verifyChain(chain);
  assert.equal(r.ok, true);
  assert.equal(r.count, 3);
  assert.equal(r.brokenAt, null);
});

test("changing one character of a copied entry's content is detected", async () => {
  const copy = chain.map((e) => ({ ...e }));
  copy[1].content = copy[1].content.replace("revision", "revisiom");
  const r = await verifyChain(copy);
  assert.equal(r.ok, false);
  assert.equal(r.brokenAt, 2);
  assert.deepEqual(r.entries[1].reasons, ["content hash mismatch"]);
  assert.equal(r.entries[0].ok, true);
  assert.equal(r.entries[2].ok, true); // its stored links still agree with #2's stored chain_hash
});

test("a changed timestamp breaks the chain hash", async () => {
  const copy = chain.map((e) => ({ ...e }));
  copy[0].created_at = "2026-12-08T21:29:54.391268+00:00";
  const r = await verifyChain(copy);
  assert.equal(r.brokenAt, 1);
  assert.deepEqual(r.entries[0].reasons, ["chain hash mismatch"]);
});

test("a rewritten link and a seq gap are detected", async () => {
  const copy = chain.map((e) => ({ ...e }));
  copy[2].prev_hash = "f".repeat(64);
  assert.ok((await verifyChain(copy)).entries[2].reasons.includes("prev_hash mismatch"));
  const gap = [chain[0], chain[2]];
  const r = await verifyChain(gap);
  assert.ok(r.entries[1].reasons.includes("seq gap (expected #2)"));
});
