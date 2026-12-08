// HumAInHand Phase 3 checks (PREVIEW ONLY, never production).
// Uses one throwaway test user; its test project and entries stay in preview (append-only).
//   check:      CHECK_EMAIL=... CHECK_PASSWORD=... node scripts/check-phase3.mjs
//   unpublish:  CHECK_EMAIL=... CHECK_PASSWORD=... node scripts/check-phase3.mjs --unpublish
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { verifyChain } from "../lib/chain.ts";

const email = process.env.CHECK_EMAIL;
const password = process.env.CHECK_PASSWORD;
if (!email || !password) throw new Error("Set CHECK_EMAIL and CHECK_PASSWORD (throwaway test user).");
const COLS = "seq, entry_type, source_label, content, note, created_at, content_hash, prev_hash, chain_hash, tool, frame_links";

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const anon = () => createClientFromEnv();
const a = createClientFromEnv();
if ((await a.auth.signIn.email({ email, password })).error) {
  const up = await a.auth.signUp.email({ email, password, name: "check p3" });
  if (up.error) throw new Error(up.error.message);
  await a.auth.signIn.email({ email, password });
}

if (process.argv.includes("--unpublish")) {
  const r = await a.from("projects").update({ is_public: false }).eq("title", "Phase 3 check").select("public_slug");
  console.log("unpublished:", JSON.stringify(r.data), r.error?.message ?? "");
  process.exit(0);
}

const proj = await a.from("projects").insert({ title: "Phase 3 check" }).select("id").single();
if (proj.error) throw new Error(proj.error.message);
const id = proj.data.id;
const add = (row) => a.from("entries").insert({ project_id: id, ...row }).select(COLS).single();

const steps = [
  { entry_type: "lyric_draft", source_label: "ai_starting_point", content: "Hold on tight, don't close your eyes\nThe ground is gone, but we can fly" },
  { entry_type: "lyric_revision", source_label: "human", content: "Hold on tight, don't close your eyes\nThe ground is gone, we soar through the skies" },
  {
    entry_type: "video_prompt",
    source_label: "human",
    content: "Neon highway at night, rider on a glowing board, camera tracking low, glitch transitions",
    tool: "Pixverse",
    frame_links: "https://frames.invalid/humainhand-test/frame-1.png",
  },
  { entry_type: "video_edit", source_label: "human", content: "trimmed intro to 3s, crossfade into chorus, added captions", tool: "HappyWan", note: "first cut" },
];
const rows = [];
for (const s of steps) {
  const r = await add(s);
  if (r.error) throw new Error(`${s.entry_type}: ${r.error.code} ${r.error.message}`);
  rows.push(r.data);
}
console.log("waiting 65 s so the next entry shows '+1 min'…");
await new Promise((r) => setTimeout(r, 65_000));
const last = await add({ entry_type: "note", source_label: "mixed", content: "Picked take 2 for the chorus." });
if (last.error) throw new Error(last.error.message);
rows.push(last.data);

check("video_prompt stored with tool + frame link", rows[2].tool === "Pixverse" && rows[2].frame_links?.startsWith("https://"));
check("video_edit stored with tool + note", rows[3].tool === "HappyWan" && rows[3].note === "first cut");
check("seq 1..5", rows.map((r) => r.seq).join() === "1,2,3,4,5");

const bad = async (row) => (await a.from("entries").insert({ project_id: id, entry_type: "note", source_label: "human", content: "x", ...row })).error;
const e1 = await bad({ frame_links: "javascript:alert(1)" });
check("database rejects javascript: frame link", !!e1, e1?.code);
const e2 = await bad({ frame_links: "data:image/png;base64,AAAA" });
check("database rejects data: frame link", !!e2, e2?.code);
const e3 = await bad({ frame_links: "https://a.example/1\nhttps://a.example/2\nhttps://a.example/3\nhttps://a.example/4" });
check("database rejects 4 frame links", !!e3, e3?.code);
const e4 = await bad({ tool: "x".repeat(41) });
check("database rejects a 41-char tool", !!e4, e4?.code);
const upd = await a.from("entries").update({ tool: "Other" }).eq("project_id", id).eq("seq", 3).select();
check("tool can't be changed after logging", !!upd.error || (upd.data ?? []).length === 0, upd.error?.code ?? "0 rows");

const mine = await a.from("entries").select(COLS).eq("project_id", id).order("seq");
const v = await verifyChain(mine.data ?? []);
check("chain verifies with the unchanged recipe (5 entries, mixed kinds)", v.ok && v.count === 5, JSON.stringify(v.entries.filter((x) => !x.ok)));

// Signed out: private first
const privTool = await anon().from("entries").select("tool, frame_links").eq("project_id", id);
check("anon can't read tool/frame_links of a private project", (privTool.data ?? []).length === 0, privTool.error?.code ?? "[]");

const pub = await a.from("projects").update({ is_public: true }).eq("id", id).select("public_slug").single();
const slug = pub.data?.public_slug;
const pe = await anon().from("public_entries").select(COLS).eq("public_slug", slug).order("seq");
check("anon sees tool + frame_links via public_entries once published", pe.data?.[2]?.tool === "Pixverse" && !!pe.data?.[2]?.frame_links, pe.error?.code ?? "");
check("public chain verifies", (await verifyChain(pe.data ?? [])).ok);
const ownerCol = await anon().from("public_entries").select("owner_id").eq("public_slug", slug);
check("public view still has no owner_id", !!ownerCol.error, ownerCol.error?.code);

// The seeded Ride of Your Life preview demo still verifies
const ride = await anon().from("public_entries").select(COLS).eq("public_slug", "a2bb4087f1d8").order("seq");
const rv = await verifyChain(ride.data ?? []);
check("Ride of Your Life (preview) still verifies", rv.ok && rv.count === 2, `${rv.count} entries`);

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
console.log(`test proof page slug (left published for the browser check): ${slug}`);
process.exitCode = failed ? 1 : 0;
