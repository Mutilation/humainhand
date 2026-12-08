// One-time seed: the public "Ride of Your Life" demo project.
//
// Run from the repo folder (Node 24 runs this TypeScript file directly):
//   node scripts/seed-ride-of-your-life.ts --env preview --dry-run   (show the plan, write nothing)
//   node scripts/seed-ride-of-your-life.ts --env preview             (needs SEED_EMAIL + SEED_PASSWORD)
//   node scripts/seed-ride-of-your-life.ts --env production          (only after Cody's yes)
//
// SEED_EMAIL / SEED_PASSWORD: a demo account already signed up on that environment's site.
// They are read from the environment only, never stored. Entries are append-only: a seeded
// entry can never be removed, so the script refuses to run twice for the same account.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@aws-amplifygen3/backend-client-js";

type SeedEntry = { entry_type: string; source_label: string; content: string; note: string | null };
type SeedData = { title: string; entries: SeedEntry[] };

// The sites' own URLs, as printed by `aws amplifygen3 deploy` ("Visit:"). SITE_URL overrides.
const SITES: Record<string, string> = {
  preview: "https://preview-ps5e--humainhand.amplify.app",
  production: "https://humainhand.amplify.app",
};

const args = process.argv.slice(2);
const envIdx = args.indexOf("--env");
const env = envIdx >= 0 ? args[envIdx + 1] : "preview";
const dryRun = args.includes("--dry-run");
if (!env || !(env in SITES)) {
  console.error("Use --env preview or --env production.");
  process.exit(2);
}

const data: SeedData = JSON.parse(
  readFileSync(new URL("./seed-data/ride-of-your-life.json", import.meta.url), "utf8"),
);

console.log(`Seed plan for "${data.title}" on ${env}:`);
data.entries.forEach((e, i) => {
  const lines = e.content.split("\n");
  console.log(
    `  #${i + 1}  ${e.entry_type} / ${e.source_label} / ${lines.length} lines, ${e.content.length} chars` +
      `  first line: ${JSON.stringify(lines[0])}  note: ${JSON.stringify(e.note)}`,
  );
});
console.log("  then: publish the project and print its /p/<slug> link.");
if (dryRun) {
  console.log("\nDry run: nothing written.");
  process.exit(0);
}

const email = process.env.SEED_EMAIL;
const password = process.env.SEED_PASSWORD;
if (!email || !password) {
  console.error("\nSet SEED_EMAIL and SEED_PASSWORD (a demo account signed up on the site) and run again.");
  process.exit(2);
}

function backendInfo(): { url: string; key: string } {
  if (process.env.AMPLIFY_BACKEND_URL && process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY) {
    return { url: process.env.AMPLIFY_BACKEND_URL, key: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY };
  }
  const out = execFileSync("aws", ["amplifygen3", "backend", "info", "-e", env, "--app", "humainhand", "--output", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    shell: process.platform === "win32",
  });
  const info = JSON.parse(out);
  return { url: info.BackendUrl, key: info.PublishableKey };
}

const { url, key } = backendInfo();
const backend = createClient(url, key);

const signIn = await backend.auth.signIn.email({ email, password });
if (signIn.error) {
  console.error(
    `\nCouldn't sign in as ${email} on ${env} (${signIn.error.code ?? signIn.error.message}).` +
      `\nSign up that account at ${SITES[env]}/signup first (each environment has its own accounts), then run again.`,
  );
  process.exit(1);
}

const existing = await backend.from("projects").select("id, public_slug").eq("title", data.title);
if (existing.error) throw new Error(`Checking for an existing project failed: ${existing.error.message}`);
if ((existing.data ?? []).length > 0) {
  const slug = existing.data![0].public_slug;
  console.log(`\n"${data.title}" already exists for ${email} on ${env}. Nothing added (entries can't be removed).`);
  if (slug) console.log(`Its proof page: ${process.env.SITE_URL ?? SITES[env]}/p/${slug}`);
  process.exit(0);
}

const project = await backend.from("projects").insert({ title: data.title }).select("id").single();
if (project.error) throw new Error(`Creating the project failed: ${project.error.message}`);
const projectId = (project.data as { id: string }).id;
console.log(`\nCreated project ${projectId}`);

for (const [i, e] of data.entries.entries()) {
  const r = await backend
    .from("entries")
    .insert({ project_id: projectId, entry_type: e.entry_type, source_label: e.source_label, content: e.content, note: e.note })
    .select("seq, created_at, chain_hash")
    .single();
  if (r.error) {
    console.error(`Entry ${i + 1} failed: ${r.error.code} ${r.error.message}. The project now has ${i} entries; don't re-run blindly.`);
    process.exit(1);
  }
  const row = r.data as { seq: number; created_at: string; chain_hash: string };
  console.log(`  logged #${row.seq} at ${row.created_at}  chain ${row.chain_hash.slice(0, 12)}…`);
}

const pub = await backend.from("projects").update({ is_public: true }).eq("id", projectId).select("public_slug").single();
if (pub.error) throw new Error(`Publishing failed: ${pub.error.message}. Publish it from the project page instead.`);
const slug = (pub.data as { public_slug: string }).public_slug;
console.log(`\nPublished. Proof page: ${process.env.SITE_URL ?? SITES[env]}/p/${slug}`);
await backend.auth.signOut();
