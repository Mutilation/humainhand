// HumAInHand Phase 1 integrity checks (spec section 5.5).
// Run ONLY against the local stack or a preview deployment, never production:
// it signs up two throwaway test users (delete them afterwards; their emails are printed).
//
//   AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_PASSWORD=<throwaway> node scripts/check-integrity.mjs
import { createHash } from "node:crypto";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";

const password = process.env.CHECK_PASSWORD;
if (!password) throw new Error("Set CHECK_PASSWORD to a throwaway test password.");

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
const sha256 = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const tsString = (iso) => {
  // Postgres returns e.g. 2026-12-08T21:10:11.123456+00:00; rebuild the trigger's UTC format.
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]00(?::?00)?)$/);
  if (!m) throw new Error(`unexpected timestamp format: ${iso}`);
  return `${m[1]}T${m[2]}.${(m[3] ?? "").padEnd(6, "0")}Z`;
};

async function user(tag) {
  const backend = createClientFromEnv(); // each Node client is its own session
  const email = `hh-check-${tag}-${Date.now()}@example.com`;
  console.log("test user:", email);
  for (const r of [
    await backend.auth.signUp.email({ email, password, name: `check ${tag}` }),
    await backend.auth.signIn.email({ email, password }),
  ])
    if (r.error) throw new Error(`${tag}: ${r.error.code ?? ""} ${r.error.message}`);
  return backend;
}

const a = await user("a");
const b = await user("b");

// --- Project for user A
const proj = await a.from("projects").insert({ title: "Integrity check" }).select("id").single();
if (proj.error) throw new Error(`create project: ${proj.error.code} ${proj.error.message}`);
const projectId = proj.data.id;

// --- 1. Three entries: seq 1..3 and a linked chain
const cols = "id, seq, content, created_at, content_hash, prev_hash, chain_hash";
const entries = [];
for (const [i, content] of ["first draft\nline two", "revision ✍️", "a note"].entries()) {
  const r = await a
    .from("entries")
    .insert({ project_id: projectId, entry_type: i === 2 ? "note" : "lyric_draft", source_label: "human", content })
    .select(cols)
    .single();
  if (r.error) throw new Error(`insert ${i + 1}: ${r.error.code} ${r.error.message}`);
  entries.push(r.data);
}
check("seq is 1, 2, 3", entries.map((e) => e.seq).join(",") === "1,2,3");
check("first prev_hash is 64 zeros", entries[0].prev_hash === "0".repeat(64));
check("entry 2 prev_hash = entry 1 chain_hash", entries[1].prev_hash === entries[0].chain_hash);
check("entry 3 prev_hash = entry 2 chain_hash", entries[2].prev_hash === entries[1].chain_hash);
let recomputed = true;
for (const e of entries) {
  if (sha256(e.content) !== e.content_hash) recomputed = false;
  if (sha256(e.prev_hash + e.content_hash + tsString(e.created_at)) !== e.chain_hash) recomputed = false;
}
check("hashes recompute independently (Node crypto)", recomputed);

// --- 2. Client-supplied server fields are overwritten
const fake = await a
  .from("entries")
  .insert({
    project_id: projectId,
    entry_type: "note",
    source_label: "mixed",
    content: "tamper attempt",
    created_at: "2000-01-01T00:00:00Z",
    content_hash: "f".repeat(64),
    prev_hash: "e".repeat(64),
    chain_hash: "d".repeat(64),
    seq: 99,
  })
  .select(cols)
  .single();
if (fake.error) {
  check("server overrides fake created_at/hashes/seq", false, `${fake.error.code} ${fake.error.message}`);
} else {
  const f = fake.data;
  check(
    "server overrides fake created_at/hashes/seq",
    !f.created_at.startsWith("2000") &&
      f.content_hash === sha256("tamper attempt") &&
      f.prev_hash === entries[2].chain_hash &&
      f.chain_hash !== "d".repeat(64) &&
      f.seq === 4,
    `stored seq=${f.seq} created_at=${f.created_at}`,
  );
}

// --- 3. UPDATE and DELETE as the owner both fail
const upd = await a.from("entries").update({ content: "rewritten history" }).eq("id", entries[0].id).select();
const afterUpd = await a.from("entries").select("content").eq("id", entries[0].id).single();
check(
  "owner UPDATE blocked",
  (!!upd.error || (upd.data ?? []).length === 0) && afterUpd.data?.content === entries[0].content,
  upd.error ? `${upd.error.code}: ${upd.error.message}` : "0 rows",
);
const del = await a.from("entries").delete().eq("id", entries[0].id).select();
const afterDel = await a.from("entries").select("id").eq("id", entries[0].id);
check(
  "owner DELETE blocked",
  (!!del.error || (del.data ?? []).length === 0) && afterDel.data?.length === 1,
  del.error ? `${del.error.code}: ${del.error.message}` : "0 rows",
);

// --- 4. Second user can't read or add to user A's project
const bProj = await b.from("projects").select("id").eq("id", projectId);
const bRead = await b.from("entries").select("id").eq("project_id", projectId);
check("user B can't see A's project", !bProj.error && bProj.data.length === 0);
check("user B can't read A's entries", !bRead.error && bRead.data.length === 0);
const bIns = await b
  .from("entries")
  .insert({ project_id: projectId, entry_type: "note", source_label: "human", content: "intruder" })
  .select("id");
check("user B can't add entries to A's project", !!bIns.error, bIns.error ? `${bIns.error.code}` : "insert succeeded!");
const anon = createClientFromEnv();
const anonRead = await anon.from("entries").select("id");
check("signed-out visitor reads nothing", !!anonRead.error || (anonRead.data ?? []).length === 0, anonRead.error?.code ?? "");

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exitCode = failed ? 1 : 0;
