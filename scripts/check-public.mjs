// HumAInHand Phase 2 checks: publish/unpublish, signed-out access, browser verifier recipe.
// Run ONLY against preview (or local), never production. Signs up ONE throwaway user
// (email printed; delete it afterwards). Its test project and entries stay (append-only).
//
//   AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_PASSWORD=<throwaway> node scripts/check-public.mjs
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { verifyChain } from "../lib/chain.ts";

const password = process.env.CHECK_PASSWORD;
if (!password) throw new Error("Set CHECK_PASSWORD to a throwaway test password.");

const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const anon = () => createClientFromEnv(); // a fresh client never signed in = anon

const a = createClientFromEnv();
const email = `hh-check-pub-${Date.now()}@example.com`;
console.log("test user:", email);
for (const r of [await a.auth.signUp.email({ email, password, name: "check pub" }), await a.auth.signIn.email({ email, password })])
  if (r.error) throw new Error(`${r.error.code} ${r.error.message}`);

const proj = await a.from("projects").insert({ title: "Public page check" }).select("id, is_public, public_slug").single();
if (proj.error) throw new Error(`create project: ${proj.error.message}`);
const id = proj.data.id;
check("new project is private with no slug", proj.data.is_public === false && proj.data.public_slug === null);
for (const [label, content] of [
  ["ai_starting_point", "The ground is gone, but we can fly\nnone of us alone"],
  ["human", "The ground is gone, we soar through the skies\nnone of us alone"],
]) {
  const r = await a.from("entries").insert({ project_id: id, entry_type: "lyric_draft", source_label: label, content }).select("seq").single();
  if (r.error) throw new Error(`insert: ${r.error.message}`);
}

// --- Private project: invisible signed out, even with its id
const anonEntriesById = await anon().from("entries").select("seq, content").eq("project_id", id);
check("anon can't read a private project's entries by id", (anonEntriesById.data ?? []).length === 0, anonEntriesById.error?.code ?? "[]");
const anonProjById = await anon().from("projects").select("id, title").eq("id", id);
check("anon can't read a private project by id", (anonProjById.data ?? []).length === 0, anonProjById.error?.code ?? "[]");
const anonViewEntries = await anon().from("public_entries").select("seq").eq("content", "none of us alone");
check("public_entries view shows nothing private", !anonViewEntries.error, anonViewEntries.error?.code ?? "");

// --- Publish
const pub = await a.from("projects").update({ is_public: true }).eq("id", id).select("is_public, public_slug").single();
const slug = pub.data?.public_slug;
check("publish sets is_public and a 12-char slug", pub.data?.is_public === true && /^[0-9a-f]{12}$/.test(slug ?? ""), slug ?? pub.error?.message);

const vp = await anon().from("public_projects").select("public_slug, title, created_at").eq("public_slug", slug);
check("anon reads the published project through public_projects", vp.data?.length === 1 && vp.data[0].title === "Public page check");
const ve = await anon()
  .from("public_entries")
  .select("seq, content, created_at, content_hash, prev_hash, chain_hash")
  .eq("public_slug", slug)
  .order("seq");
check("anon reads the published entries through public_entries", ve.data?.length === 2, ve.error?.code ?? "");
const v = await verifyChain(ve.data ?? []);
check("browser verifier recipe (lib/chain.ts) passes on real rows", v.ok && v.count === 2, JSON.stringify(v.entries));
console.log("      created_at as the Data API returns it:", ve.data?.[0]?.created_at);

const ownerCol = await anon().from("projects").select("owner_id").eq("id", id);
check("anon can't read owner_id even on a published project", !!ownerCol.error, ownerCol.error?.code ?? "returned rows!");
const ownerColView = await anon().from("public_entries").select("owner_id").eq("public_slug", slug);
check("views don't expose owner_id", !!ownerColView.error, ownerColView.error?.code ?? "returned rows!");

// --- Writes as anon or to server-owned columns are refused
const anonUpd = await anon().from("projects").update({ is_public: false }).eq("id", id).select();
check("anon can't change a project", !!anonUpd.error || (anonUpd.data ?? []).length === 0, anonUpd.error?.code ?? "0 rows");
const anonIns = await anon().from("entries").insert({ project_id: id, entry_type: "note", source_label: "human", content: "x" });
check("anon can't add entries", !!anonIns.error, anonIns.error?.code ?? "inserted!");
const slugChange = await a.from("projects").update({ public_slug: "aaaaaaaaaaaa" }).eq("id", id).select();
check("owner can't set public_slug", !!slugChange.error, slugChange.error?.code ?? "changed!");
const ownerChange = await a.from("projects").update({ owner_id: "someone-else" }).eq("id", id).select();
check("owner can't change owner_id", !!ownerChange.error, ownerChange.error?.code ?? "changed!");

// --- Unpublish, then republish keeps the slug
await a.from("projects").update({ is_public: false }).eq("id", id);
const gone = await anon().from("public_projects").select("public_slug").eq("public_slug", slug);
const goneE = await anon().from("public_entries").select("seq").eq("public_slug", slug);
check("unpublish hides project and entries from anon", (gone.data ?? []).length === 0 && (goneE.data ?? []).length === 0);
const again = await a.from("projects").update({ is_public: true }).eq("id", id).select("public_slug").single();
check("republish keeps the same slug", again.data?.public_slug === slug, again.data?.public_slug);
await a.from("projects").update({ is_public: false }).eq("id", id); // leave the test project private

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
console.log(`slug used: ${slug}`);
process.exitCode = failed ? 1 : 0;
