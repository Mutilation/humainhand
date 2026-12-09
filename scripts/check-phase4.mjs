// HumAInHand Phase 4 checks: landing + /verify pages, JSON export of a published proof
// (built with lib/proofExport.ts from the same public views the proof page reads), verify + tamper,
// no private fields, and unpublished projects can't be exported signed out.
//
// Read-only part (safe on any environment):
//   SITE_URL=https://... DEMO_SLUG=<slug> AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... node scripts/check-phase4.mjs
// Optional write part, PREVIEW ONLY: also set CHECK_ENV=preview CHECK_PASSWORD=<throwaway>.
// It signs up one throwaway user (email printed; delete it afterwards) whose test project stays (append-only).
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { writeFileSync } from "node:fs";
import { verifyChain } from "../lib/chain.ts";
import { buildProofExport, parseProofExport, toChain } from "../lib/proofExport.ts";

const { SITE_URL, DEMO_SLUG, CHECK_ENV, CHECK_PASSWORD, EXPORT_OUT } = process.env;
if (!SITE_URL || !DEMO_SLUG) throw new Error("Set SITE_URL and DEMO_SLUG.");

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const anon = () => createClientFromEnv();
const COLS = "seq, entry_type, source_label, tool, content, note, frame_links, created_at, content_hash, prev_hash, chain_hash";

async function exportSlug(slug) {
  const db = anon();
  const p = await db.from("public_projects").select("public_slug, title, created_at").eq("public_slug", slug).maybeSingle();
  if (p.error || !p.data) return null;
  const e = await db.from("public_entries").select(COLS).eq("public_slug", slug).order("seq", { ascending: true });
  if (e.error) return null;
  return buildProofExport(p.data, e.data, SITE_URL);
}

// --- Pages (static)
const home = await fetch(`${SITE_URL}/`).then(async (r) => ({ status: r.status, text: await r.text() }));
check("landing page 200", home.status === 200);
for (const s of ["See a sample proof", "Start a journal", "I&#x27;m Cody, an independent musician", "It does not by itself prove who wrote the content", "#personal-expression", "github.com/Mutilation/humainhand", "/verify"])
  check(`landing contains "${s}"`, home.text.includes(s));
const verifyPage = await fetch(`${SITE_URL}/verify`).then(async (r) => ({ status: r.status, text: await r.text() }));
check("/verify 200 with the recipe", verifyPage.status === 200 && verifyPage.text.includes("chain_hash = hex(SHA-256(prev_hash + content_hash + created_at))"));

// --- Demo export
const exp = await exportSlug(DEMO_SLUG);
check("demo proof exports signed out", !!exp, DEMO_SLUG);
if (exp) {
  const json = JSON.stringify(exp, null, 2);
  if (EXPORT_OUT) writeFileSync(EXPORT_OUT, json + "\n");
  const parsed = parseProofExport(json);
  const v = await verifyChain(toChain(parsed.entries));
  check("export verifies (/verify logic)", v.ok, `${v.count} entries`);
  check("timestamps in canonical hash form", parsed.entries.every((e) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(e.created_at)));
  check("has hash_recipe and disclaimer", exp.hash_recipe.includes("SHA-256") && exp.disclaimer.includes("does not by itself prove"));
  check("no owner_id / id / project_id / emails", !/owner_id|"id"|project_id|is_public|@[a-z0-9-]+\.[a-z]/i.test(json));
  check("top-level keys exactly the spec", JSON.stringify(Object.keys(exp)) === JSON.stringify(["format", "format_version", "project", "exported_at", "entries", "hash_recipe", "disclaimer"]));
  const t = JSON.parse(json);
  const k = Math.min(2, t.entries.length) - 1;
  t.entries[k].content = t.entries[k].content.replace(/[a-z]/, (c) => (c === "a" ? "b" : "a"));
  const bad = await verifyChain(toChain(parseProofExport(JSON.stringify(t)).entries));
  check("one changed character is reported", !bad.ok && bad.brokenAt === t.entries[k].seq, `broken at #${bad.brokenAt}`);
}

// --- Unpublished / unknown slugs give nothing signed out
check("well-formed unknown slug can't be exported", (await exportSlug("000000000000")) === null);
// Phase 2 RLS lets anon read published rows only; every project anon can see must be published.
const rawProjects = await anon().from("projects").select("is_public");
check("anon sees only published projects in the projects table", !rawProjects.error && (rawProjects.data ?? []).every((p) => p.is_public === true), `${rawProjects.data?.length ?? 0} visible`);

// --- Optional preview-only: publish, export, unpublish, export refused
if (CHECK_ENV === "preview" && CHECK_PASSWORD) {
  const a = createClientFromEnv();
  const email = `hh-check-p4-${Date.now()}@example.com`;
  console.log("test user:", email);
  for (const r of [await a.auth.signUp.email({ email, password: CHECK_PASSWORD, name: "check p4" }), await a.auth.signIn.email({ email, password: CHECK_PASSWORD })])
    if (r.error) throw new Error(`${r.error.code} ${r.error.message}`);
  const proj = await a.from("projects").insert({ title: "Phase 4 export check" }).select("id").single();
  if (proj.error) throw new Error(proj.error.message);
  const ins = await a.from("entries").insert({ project_id: proj.data.id, entry_type: "note", source_label: "human", content: "export check" });
  if (ins.error) throw new Error(ins.error.message);
  const pub = await a.from("projects").update({ is_public: true }).eq("id", proj.data.id).select("public_slug").single();
  const slug = pub.data?.public_slug;
  const e1 = await exportSlug(slug);
  check("published test project exports", e1?.entries.length === 1 && (await verifyChain(toChain(e1.entries))).ok);
  await a.from("projects").update({ is_public: false }).eq("id", proj.data.id);
  check("after unpublish, the same slug can't be exported signed out", (await exportSlug(slug)) === null, slug);
  const ve = await anon().from("public_entries").select("seq").eq("public_slug", slug);
  check("after unpublish, public_entries returns nothing", (ve.data ?? []).length === 0);
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
