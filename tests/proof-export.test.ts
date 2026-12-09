// Unit tests for lib/proofExport.ts: the JSON export round-trips through /verify's checks,
// and the README's "any SHA-256 tool" recipe (Node crypto here) reproduces every hash.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { GENESIS_HASH, verifyChain } from "../lib/chain.ts";
import { buildProofExport, exportFilename, parseProofExport, toChain } from "../lib/proofExport.ts";

const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

// Rows as the public view returns them (Postgres text timestamps, trailing zeros dropped).
const rows = (() => {
  const items = [
    { content: "AI draft line", created_at: "2026-12-08T21:29:54.391267+00:00", ts: "2026-12-08T21:29:54.391267Z", source_label: "ai_starting_point" },
    { content: "My rewrite ✍️ line", created_at: "2026-12-08T21:30:00.5+00:00", ts: "2026-12-08T21:30:00.500000Z", source_label: "human" },
    { content: "Final", created_at: "2026-12-08T13:31:00-08:00", ts: "2026-12-08T21:31:00.000000Z", source_label: "mixed" },
  ];
  let prev = GENESIS_HASH;
  return items.map((it, i) => {
    const content_hash = sha(it.content);
    const chain_hash = sha(prev + content_hash + it.ts);
    const row = {
      seq: i + 1, entry_type: "lyric", source_label: it.source_label, content: it.content, note: null, tool: null,
      frame_links: null, created_at: it.created_at, content_hash, prev_hash: prev, chain_hash,
      owner_id: "must-not-appear",
    };
    prev = chain_hash;
    return row;
  });
})();

const project = { title: "Ride of Your Life", public_slug: "8bcf353b434e", created_at: "2026-12-08T21:00:00+00:00" };
const exp = buildProofExport(project, rows, "https://humainhand.amplify.app");
const json = JSON.stringify(exp, null, 2);

test("export has the public fields, canonical timestamps and no owner id", () => {
  assert.equal(exp.format, "humainhand-proof");
  assert.equal(exp.format_version, 1);
  assert.equal(exp.project.proof_url, "https://humainhand.amplify.app/p/8bcf353b434e");
  assert.equal(exp.project.created_at, "2026-12-08T21:00:00.000000Z");
  assert.deepEqual(exp.entries.map((e) => e.created_at), [
    "2026-12-08T21:29:54.391267Z", "2026-12-08T21:30:00.500000Z", "2026-12-08T21:31:00.000000Z",
  ]);
  assert.ok(!json.includes("owner_id") && !json.includes("must-not-appear"));
  assert.match(exp.hash_recipe, /chain_hash = hex\(SHA-256\(prev_hash \+ content_hash \+ created_at\)\)/);
});

test("the recipe as written reproduces every hash with plain SHA-256", () => {
  let prev = GENESIS_HASH;
  for (const e of exp.entries) {
    assert.equal(sha(e.content), e.content_hash);
    assert.equal(e.prev_hash, prev);
    assert.equal(sha(e.prev_hash + e.content_hash + e.created_at), e.chain_hash);
    prev = e.chain_hash;
  }
});

test("parsed export verifies; one changed character breaks it at that entry", async () => {
  const ok = await verifyChain(toChain(parseProofExport(json).entries));
  assert.equal(ok.ok, true);
  assert.equal(ok.count, 3);
  const tampered = JSON.parse(json);
  tampered.entries[1].content = tampered.entries[1].content.replace("rewrite", "rewrote");
  const bad = await verifyChain(toChain(parseProofExport(JSON.stringify(tampered)).entries));
  assert.equal(bad.ok, false);
  assert.equal(bad.brokenAt, 2);
});

test("rejects files that aren't exports", () => {
  assert.throws(() => parseProofExport("not json"), /valid JSON/);
  assert.throws(() => parseProofExport('{"format":"other"}'), /humainhand-proof/);
});

test("filename", () => {
  assert.equal(exportFilename("Ride of Your Life", "8bcf353b434e"), "humainhand-ride-of-your-life-8bcf353b434e.json");
});
