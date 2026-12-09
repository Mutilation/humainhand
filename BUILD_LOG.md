# HumAInHand: build log (Phase 1)

Hackathon proof that the AWS Agent Toolkit `aws-amplify` skill was installed and used to build this app.

- **Date:** 2026-12-08
- **Machine:** Windows 11 Pro (10.0.26100), PowerShell
- **AWS region:** us-east-2
- **AWS CLI:** aws-cli/2.43.5 Python/3.14.10 Windows/11
- **Builder:** Claude Code (Claude Opus 5.5) following the `aws-amplify` skill

## Agent Toolkit proof

`aws agent-toolkit list-installed-skills` lists 28 skills for agent **Claude Code**, including:

```
{ "agent": "Claude Code", "name": "aws-amplify", "path": "C:\\Users\\User/.claude/skills\\aws-amplify\\SKILL.md" }
```

Screenshots: none saved by the builder (Cody can add the path here if he takes them).

## Prerequisites (2026-12-08)

| Tool | Result |
|---|---|
| Node.js | v24.14.0 ✓ (needs 22.12+) |
| npm | 11.9.0 ✓ |
| Git | 2.53.0.windows.2 ✓ |
| Docker / Finch | **not installed**. Cody chose to skip it and test against the Amplify `preview` environment in the cloud instead (no admin install). |
| AWS CLI | 2.43.5 ✓, `aws sts get-caller-identity` OK, region us-east-2 |
| `aws amplifygen3` | works; `aws amplifygen3 app list` → "No apps found in this account and region." |
| aws-amplify skill | installed ✓ |

Skill files read: `SKILL.md`, `references/getting-started.md`, `references/agent-workflows.md`, `references/backend-start.md`.

## Log

### 1. Clone + git identity
- `git clone https://github.com/Mutilation/humainhand.git C:\Users\User\Documents\humainhand` (folder did not exist; repo had README, .gitignore, LICENSE).
- Repo-local git identity set to `Cody Savage <Mutilation@users.noreply.github.com>` (Cody's choice).

### 2. Scaffold Next.js + Amplify Gen 3
- `npx create-next-app@16.5.1 ... --ts --tailwind --app --eslint --no-cache-components` in a scratch folder, then copied into the repo without overwriting `README.md`, `LICENSE` or `.gitignore` (create-next-app refuses a folder that already has a README). `--no-cache-components` per `getting-started.md` ("Framework Adapters").
- `.gitignore` merged: added `/out/`, `next-env.d.ts`, `/.amplify/`, `.secrets/`, `amplify.local.json`.
- `aws amplifygen3 local init --type fullstack --app humainhand` → wrote `amplify.jsonc` (deploy block with `npx @aws-amplifygen3/adapter-nextjs`, `backend: {}`), `migrations/`, `.secrets/`, and installed the client SDK packages. Guided by `references/backend-start.md`, `references/backend-local-setup.md`, `references/backend-page-with-login.md`.
- **Spec difference:** the spec mentions `aws amplifygen3 create --name humainhand`. The skill says a project that `local init` set up needs no `create` (`agent-workflows.md`, "Sequencing Rules"); the first `aws amplifygen3 deploy` creates the app. Followed the skill.

### 3. Database schema (migration)
- `aws amplifygen3 local migration create --description "create projects and entries"` → `migrations/20261208210825_create_projects_and_entries.sql`. Guided by `references/backend-migrations-create.md`, `references/backend-auth-grants-rls.md`, `references/backend-postgres-best-practices.md`.
- Tables `public.projects` and `public.entries`, owner columns `text not null default auth.uid()`, indexes on owner columns, RLS enabled, policies with `(select auth.uid())`, grants in the same migration.
- `entries` BEFORE INSERT trigger: rejects unless the project belongs to the caller, locks the project row (`select ... for update`), overwrites `id`, `owner_id`, `created_at`, `seq`, `prev_hash`, `content_hash`, `chain_hash`. Chain: `sha256(prev_hash || content_hash || to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))`, hex.
- BEFORE UPDATE OR DELETE row trigger and BEFORE TRUNCATE statement trigger raise `entries are append-only`. No update/delete grants on `entries`.
- Projects: owner can select, insert (title), update (title). **No delete** in Phase 1 (no grant, no policy).
- `anon` gets nothing.
- `.gitattributes` pins `migrations/*.sql` to LF so the migration checksum is the same on every machine.

**Spec differences (schema):**
- Hashing uses PostgreSQL's built-in `pg_catalog.sha256(bytea)` instead of `pgcrypto`'s `digest()`. Same SHA-256 output. Reason: no extension needed and the trigger then needs no extra function or schema permissions for the signed-in user; since Docker isn't available, the migration can only be tried with a cloud deploy, so the lowest-risk form was chosen. (The skill lists `pgcrypto` as allowed, written `create extension if not exists "pgcrypto" with schema extensions cascade;`.)
- Trigger functions are in `public`, **not** `SECURITY DEFINER` (skill: never use `SECURITY DEFINER` to work around RLS; `grants-rls.md`). They run as the inserting user, so RLS still applies inside them. Functions returning `trigger` can't be called through `/rest/rpc`.
- `entries` gets a table-level `insert` grant (not column-level) so a client that sends `created_at`/hashes is not refused but overwritten, matching spec 5.5 test 2. The trigger also overwrites `id`, so a client can't pick its own key.

### 4. Auth
- No `backend.auth` block written: the skill says email + password sign-in is on by default and email verification is off by default (`references/backend-auth-config.md`, `references/backend-auth-signup-email.md`, `agent-workflows.md` "Sequencing Rules": don't write `backend.auth` only to turn it on). The deployed site's own URL is trusted automatically, so no `trustedOrigins` needed.
- Client: `@aws-amplifygen3/backend-client-js` `createClient(AMPLIFY_BACKEND_URL, AMPLIFY_BACKEND_PUBLISHABLE_KEY)` with both values inlined via `next.config.ts` `env` (`references/backend-page-with-login.md` step 4-5, `references/backend-sdk-client.md`, `references/backend-sdk-auth.md`). Calls: `auth.signUp.email`, `auth.signIn.email`, `auth.getSession`, `auth.signOut`; error codes mapped to plain sentences (e.g. `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` → "That email is already registered").

### 5. UI
- `/` landing, `/signup`, `/signin`, `/projects` (list + create), `/projects/[id]` (add entry form; entries list with #seq, type, source label, content with line breaks, note, UTC + local timestamp, first 12 chars of content and chain hash with full value on hover/click). No edit/delete buttons.
- `npm run build` ✓ and `eslint` ✓ locally.

### 6. Integrity test script
- `scripts/check-integrity.mjs` (pattern from `references/backend-page-with-login.md` step 6): signs up two throwaway users against **preview only**, runs the spec 5.5 checks and also recomputes every hash independently with Node's `crypto`.

### 7. Deploy to preview (2026-12-08)
- `aws amplifygen3 deploy` (preview, the default). Created app `humainhand` in us-east-2 and its IAM roles (created by the CLI for the app), uploaded the source, created the backend, applied 1 migration, built with the Next.js adapter. Deployment `2szltgwg03` succeeded in 52s.
- Visit: https://preview-ps5e--humainhand.amplify.app. `/health` 200, site 200. Guided by `references/deployment-deploy.md`, `references/backend-deploy.md`.
- Deploy warning: "Security lint NOT run" (needs Docker or a local psql 16+). Not run; neither is installed. RLS was instead tested through the Data API as real users (below), which is what the skill recommends for policies (`references/backend-auth-grants-rls.md`).
- Checks: all pages 200; the built JS bundle contains the preview `AMPLIFY_BACKEND_URL` (`references/backend-page-with-login.md` step 7); CORS preflight from the site origin to `/auth/get-session` returns `access-control-allow-origin: https://preview-ps5e--humainhand.amplify.app`.
- `aws amplifygen3 access-control get` → "No identity provider is configured for this app." So access control is off and the site is public.

### 8. Integrity tests (spec 5.5), against preview, 2026-12-08
`aws amplifygen3 backend info -e preview --output json` for the URL/key, then `node scripts/check-integrity.mjs` with two throwaway users (Cody approved):

```
PASS  seq is 1, 2, 3
PASS  first prev_hash is 64 zeros
PASS  entry 2 prev_hash = entry 1 chain_hash
PASS  entry 3 prev_hash = entry 2 chain_hash
PASS  hashes recompute independently (Node crypto)
PASS  server overrides fake created_at/hashes/seq  (stored seq=4 created_at=2026-12-08T21:29:54.391267+00:00)
PASS  owner UPDATE blocked  (42501: permission denied for table entries)
PASS  owner DELETE blocked  (42501: permission denied for table entries)
PASS  user B can't see A's project
PASS  user B can't read A's entries
PASS  user B can't add entries to A's project  (42501)
PASS  signed-out visitor reads nothing  (42501)
12/12 checks passed
```

- UPDATE/DELETE are stopped first by the missing grants (42501). The `entries are append-only` triggers are a second layer that also stops roles that do have table privileges (e.g. an admin SQL session); that layer was not exercised here because `db query` needs Docker or a local psql.
- Test users deleted afterwards: `aws amplifygen3 backend user delete --env preview --email <test email> --yes` (x2). Their test project and 4 entries remain in the preview database (append-only by design; preview only).

### 9. Deploy to production (Cody said yes), 2026-12-08
- `aws amplifygen3 deploy -e production` → deployment `0xep38at0k` succeeded in 1m 00s; production has its own empty database ("production" branch); 1 migration applied.
- Visit: **https://humainhand.amplify.app**. `/health` 200, site 200, CORS preflight from `https://humainhand.amplify.app` allowed. Access control off (public, for judges).

### 10. GitHub connection
- `aws amplifygen3 app edit --git https://github.com/Mutilation/humainhand --git-branch main` → "GitHub account 'Mutilation' is not connected to Amplify." The CLI printed the console link for installing the AWS Amplify Gen 3 GitHub App: https://us-east-2.console.aws.amazon.com/amplifygen3/create?provider=github&region=us-east-2&source=git. Cody installed it in the browser; the same command was run again and succeeded: production tracks `main`, preview every other branch (`references/core-git.md`, "Git connection").
- `git push origin main` needs Cody's GitHub sign-in (the agent shell can't prompt). Once connected, every push to `main` deploys production; other branches deploy to preview.

## Cost notes
- Resources created: the Amplify Gen 3 app `humainhand` (us-east-2), its backend (managed PostgreSQL + auth) with two database branches (`source-upload` for preview CLI deploys, `production`), and the IAM roles `aws amplifygen3 deploy` creates for the app. That's all.
- Not created: no S3 buckets or integrations, Lambda, Route 53, custom domains, Bedrock, CloudWatch log exports, Secrets Manager entries, Web ACLs or access-control identity providers. Only text is stored in the database.
- Plan: the CLI has no command that shows the plan (`references/backend-deploy.md`), so the Basic ($0) plan has to be confirmed in the Amplify console. Nothing was upgraded and no overages were turned on.
- Deploys so far: 2 (1 preview, 1 production).
- On the free plan, a backend unused for 7 days is paused (data kept). If judges report errors after a quiet week: `aws amplifygen3 backend resume --app humainhand` (`references/backend-environments.md`).

---

# Phase 2 (2026-12-08): diff timeline, chain verifier, public proof pages, seed

Skill files used this phase: `SKILL.md`, `references/backend-migrations-create.md`, `references/backend-auth-grants-rls.md`, `references/backend-auth-policies.md` ("Public read, owner write", views with `security_invoker`), `references/backend-postgres-best-practices.md`, `references/backend-sdk-client.md`, `references/backend-sdk-auth.md` (`sessionStore`), `references/deployment-deploy.md`, `references/backend-deploy.md`, `references/core-git.md`.

## Start-of-phase check
- In `C:\Users\User\Documents\humainhand`; `origin/main` = `34fa44d` (Cody had already pushed `bbfeaa3` and `34fa44d`).
- **Spec difference:** the spec says GitHub isn't connected yet. It is: `aws amplifygen3 app get --app humainhand` shows `Repository: https://github.com/Mutilation/humainhand`, `Branch: main`; `env get` shows production deploys pushes to `main`, preview deploys pushes to `*, !main`. So **a push to `main` deploys production.**
- Preview URL: 200.
- Hash recipe read from `migrations/20261208210825_create_projects_and_entries.sql` (see "Hash recipe" below).

## Migration `20261208221459_public_proof_pages.sql`
- `aws amplifygen3 local migration create --description "public proof pages"` (new file, the applied one untouched).
- `projects.is_public boolean not null default false`, `projects.public_slug text unique` (12 lowercase hex chars, check constraint).
- `grant update (is_public)` to `authenticated` (title was already allowed). `public_slug`, `owner_id`, `id`, `created_at` have no client update grant.
- BEFORE UPDATE trigger `projects_before_update` (not SECURITY DEFINER): pins `id`, `owner_id`, `created_at`, `public_slug`; on first publish sets `public_slug = substr(replace(gen_random_uuid()::text,'-',''),1,12)` (built-in, no pgcrypto). The slug never changes, so links survive unpublish/republish.
- Signed-out access: RLS policies **to `anon` only** on the base tables: `projects using (is_public)`, `entries using (project_id in (select id from projects where is_public))`, plus **column-level** `grant select` to `anon` that leaves out `owner_id` (and `entries.id`). No `using (true)`, RLS stays on, no anon insert/update/delete.
- Views `public.public_projects (public_slug, title, created_at)` and `public.public_entries (public_slug, seq, entry_type, source_label, content, note, created_at, content_hash, prev_hash, chain_hash)`, both `with (security_invoker = true)` so the caller's RLS applies; `grant select` to `anon, authenticated`.
- The proof page reads only the views, with a separate signed-out client (`createClient(..., { auth: { sessionStore: "memory" } })`), so it behaves the same for visitors who are signed in.
- **Spec note:** a `security_invoker` view needs the caller to be allowed to read the base rows, so the views sit on top of anon base-table policies (the skill's "public read" pattern in `backend-auth-policies.md`) limited by `is_public` and by column grants. Consequence, by design: anyone can list *published* projects through the Data API (not private ones, and never `owner_id`).

## Hash recipe (browser verifier, `lib/chain.ts`)
```
content_hash = hex(SHA-256(UTF-8(content)))
prev_hash    = previous chain_hash, or 64 zeros for seq 1
chain_hash   = hex(SHA-256(UTF-8(prev_hash + content_hash + ts)))   // plain concatenation, no separator
ts           = created_at in UTC as YYYY-MM-DDTHH:MM:SS.ffffffZ (exactly 6 fraction digits)
```
- Timestamps: the Data API returns Postgres text such as `2026-12-08T22:23:24.255182+00:00`. Postgres drops trailing zeros (`.39` = `.390000`), omits a zero fraction and can use a non-UTC offset. `canonicalTimestamp()` parses date/time, fraction and offset; converts whole seconds to UTC with `Date.UTC` and carries the microseconds as text (no float rounding), then pads to 6 digits.
- Web Crypto `crypto.subtle.digest('SHA-256', …)`; checks content hash, prev_hash link, chain hash and seq gaps; overall "Verified: chain intact (n entries)" or "Chain broken at entry #k".

## Timeline, comparison, summary
- `diff` 9.0.0 (`diffLines`, `diffWordsWithSpace`) in the browser (`lib/diff.ts`). Line diff green/red with word highlights inside paired changed lines; long unchanged runs collapse (expandable). Count line `+a lines / −r lines / w words changed`.
- Pinned "AI starting draft → final" (first `ai_starting_point` entry, else #1 "First entry"; final = last entry, selectable); side by side on `md+`, stacked on mobile.
- Source badges: human = emerald, AI starting point = violet, mixed = amber (one component, `components/SourceBadge.tsx`, used everywhere incl. print).
- Human edit share = (words added + words removed) ÷ (words in AI draft + words added). For the Ride of Your Life seed data: 526 AI words, +27, −24 → **9.2%**; +10 / −11 lines.
- Print: `@media print` stylesheet, dark mode limited to screens, controls hidden, entries kept together where possible, full hashes printed, footer with share URL + "Generated by HumAInHand".

## Commands and tests
- `npm run build` ✓, `eslint` ✓, `npm test` (Node 24 `node --test`, TypeScript run directly) **5/5 pass**, including "changing one character of a copied entry's content is detected" → `content hash mismatch`, plus timestamp, prev_hash and seq-gap cases. Nothing in the database is changed by unit tests.
- `aws amplifygen3 deploy` (preview) → deployment `9par7z23w7` succeeded in 39s, "1 migration applied (20261208221459_public_proof_pages), 1 already applied". Security lint again not run (no Docker/psql).
- `node scripts/check-public.mjs` on preview with one throwaway user (Cody approved; deleted afterwards with `aws amplifygen3 backend user delete --env preview --email <test email> --yes`): **16/16 pass**
  - private project: anon gets `[]` for its project and entries, even by id
  - publish sets `is_public` + 12-char slug; anon reads it via both views; verifier recipe passes on real rows
  - anon `owner_id` → 42501; views have no `owner_id` (42703)
  - anon update/insert → 42501; owner can't set `public_slug` or `owner_id` → 42501
  - unpublish hides project + entries from anon; republish keeps the same slug
  - Test project "Public page check" (2 entries) left private in preview.
- `/p/<slug>` and `/p/<bad>` both serve the page (200); the "not available" message is rendered client-side.

## Print fix (2026-12-08, reported by Cody)
- Bug: printing `/p/<slug>` left page 1 blank after the "Timeline" heading and ran 11 pages, because `.entry`/`.comparison` had `break-inside: avoid` and the comparison printed both full texts side by side.
- Fix: long blocks (timeline entries, diffs, comparison, first entry) may break across pages; only small items stay whole (summary box, entry headings, single diff lines, hash-table rows); headings `break-after: avoid`; body is `display: block` in print. The comparison prints as one highlighted line diff with unchanged lines collapsed ("⋯ N unchanged lines") instead of two columns; entry #1's full text prints in two columns; diff text 8.5pt.
- `aws amplifygen3 deploy` (preview) → succeeded in 45s, no new migrations.
- Check: headless Microsoft Edge `--print-to-pdf` of the seeded demo `https://preview-ps5e--humainhand.amplify.app/p/a2bb4087f1d8` → **4 pages** (was 11); every page has content (decompressed content streams 96 KB / 84 KB / 115 KB / 46 KB, so page 1 is not blank). The page images were not viewed (no PDF renderer on this machine).
- Seed on preview: Cody ran `node scripts/seed-ride-of-your-life.ts --env preview`; published demo slug `a2bb4087f1d8`.

## Production (2026-12-08)
- Cody approved the push: `git push origin main` (`34fa44d..4a2957b`). GitHub is connected, so the push deployed production: deployment `rpqm28lmy7` succeeded, migration `20261208221459_public_proof_pages` applied (watched with `aws amplifygen3 deployment get --id rpqm28lmy7 -e production --watch`; `references/core-git.md`, `references/deployment-deploy.md`).
- Checks: `/`, `/signin`, `/p/<slug>` 200; CORS preflight from `https://humainhand.amplify.app` allowed; anon `select owner_id` on `projects` refused (401); `aws amplifygen3 access-control get` → no identity provider, so the site is public.
- Seed: Cody ran `node scripts/seed-ride-of-your-life.ts --env production` with his own account → **https://humainhand.amplify.app/p/8bcf353b434e**.
- Verified signed out (publishable key only) through `public_projects` / `public_entries`: 2 entries (#1 `ai_starting_point` 2026-12-08T22:48:47.555697Z, #2 `human` 2026-12-08T22:48:47.653093Z), `verifyChain` from `lib/chain.ts` → ok, content identical to `scripts/seed-data/ride-of-your-life.json`, human edit share 9.2%.

## Cost note (Phase 2)
Still only the Amplify Basic-plan app and its backend. No S3, Lambda, domains, Bedrock or other billable services. Builds this phase: 2 preview (CLI), 1 production (git push).

---

# Phase 3 (2026-12-08): video entries, auto-verify, quick logging, clear time

Skill files used: `SKILL.md`, `references/backend-environments.md` (each git branch's deployments get their own database), `references/core-env.md` / `core-git.md` (branch tracking), `references/backend-migrations-create.md` (never edit an applied migration), `references/backend-auth-grants-rls.md` + `backend-auth-policies.md` (column grants, `security_invoker` views), `references/deployment-deploy.md`, `references/backend-deploy.md`.

## Start-of-phase check
- Folder OK, on `main`; unpushed: `f3cb6b3` only. Work done on branch **`phase-3`**.
- Branch → environment (`aws amplifygen3 env get --env preview|production`): **production ← `main`** (push deploys, auto-promote); **preview ← every other branch** (`*, !main`; push + same-repo PR deploys, auto-promote).
- All five entry types were already selectable in the UI. Production, preview and the demo proof page returned 200.
- **Spec difference (Cody chose it):** preview testing used `aws amplifygen3 deploy` (CLI upload of the `phase-3` working tree) instead of pushing `phase-3`. Per `backend-environments.md`, a pushed git branch gets its own new, empty preview database, so the preview URL would have lost the Ride of Your Life demo and test data. The CLI deploy uses the existing `source-upload` preview database. `phase-3` was not pushed.

## Migrations
- `20261208230143_entry_tool_and_frame_links.sql`: `entries.tool text` (1–40 chars) and `entries.frame_links text` (up to 3 newline-separated `https://` URLs), both nullable; `grant select (tool, frame_links)` to `anon` (column-level, rows still limited by the Phase 2 RLS policy to published projects); `public_entries` view recreated with the two columns at the end (`security_invoker = true`).
- `20261208230700_fix_frame_links_check.sql`: the first check used a regex bound `{1,492}`; PostgreSQL caps bounds at 255, so inserts with frame links failed on preview (`2201B invalid repetition count(s)`). New migration drops and re-adds `entries_frame_links_check` as `{1,250}{0,242}` (same 500-char-per-link rule). The applied migration was not edited.
- **Hash recipe unchanged.** `tool` and `frame_links` are not hashed. **Frame links are append-only but not covered by the hash.** The UI says so too ("logged once, not part of the hash").
- **Spec difference:** the spec says "no new grants to anon on base tables". A `security_invoker` view reads base columns as the caller, so anon needs column `select` on `tool` and `frame_links` (the same pattern as Phase 2). No `owner_id`, no writes, RLS unchanged. SECURITY DEFINER views were not used (skill: never to work around access).

## App changes
- Video prompt / video edit entries with type labels, optional "Tool used" tag, frame links as lazy thumbnails (`loading="lazy"`, `referrerpolicy="no-referrer"`, max 240 px, text "Frame link n" fallback on error; URLs as text in print). Client validation (https only, ≤3, ≤500 chars) plus the database check.
- Diffs only between entries of the same kind: lyric draft ↔ lyric revision diff; a video prompt, a video edit and a note are each their own kind, else "Different kind of entry from #n, no diff." **Spec difference:** the spec groups prompt + edit as "video"; prompt → edit still produced a wall of red/green in testing, so they are separate kinds. "AI starting draft → final" and human edit share use lyric entries only.
- Auto-verify badge (`components/VerifyBadge.tsx`, same `lib/chain.ts` verifier) above the summary on `/p/[slug]` and on the project page: "Checking chain…", "✅ Verified: chain intact (n entries) · checked in your browser", "❌ Chain broken at entry #k", neutral "⚠️ Couldn't check the chain right now". Print: final state; if still checking, prints "open <share URL> to verify". "Check again" button below the hash table.
- "+ Log a step" (sticky on mobile): one big textarea (autofocus), big tap targets for type and source (last used remembered per project in this browser), "More" for note / tool / frame links, Save or Ctrl/⌘+Enter, confirmation "Logged as entry #n at <PT time> · chain <12 chars>", text kept on failure. It replaces the old bottom form.
- Dates: every entry shows "Dec 10, 2026 · 3:42 PM PT" (UTC on hover and in the hash table), "+x since #n", day headings "Day N · Thu Dec 10, 2026" (PT calendar days). Summary time span: "under 1 minute" / "18 minutes" / "4 hours, 12 minutes" / "3 days, 5 hours" / "1 entry", plus first/last logged. Project list: entry count and "last logged", most recent first.

## Commands and tests
- `npm run build` ✓, `eslint` ✓ (app lint; the Amplify `db lint` still needs Docker/psql: not run), `npm test` **9/9** (chain tamper test still passes; new tests for span/since labels, PT formatting, frame-link validation).
- `aws amplifygen3 local migration create --description "entry tool and frame links"` and `... "fix frame links check"`.
- `aws amplifygen3 deploy` (preview) ×3: migration 1 applied; fix migration applied; diff-kind fix (no migration). All succeeded.
- `node scripts/check-phase3.mjs` on preview, one throwaway user (deleted afterwards with `aws amplifygen3 backend user delete --env preview --email <test email> --yes`): **14/14 pass**: video_prompt with tool + frame link, video_edit with tool + note, seq 1..5; database rejects `data:` frame link (23514), 4 links (23514), 41-char tool (23514), `javascript:` link (refused by the managed firewall, `REQUEST_BLOCKED`, before the database); tool can't be updated (42501); 5-entry mixed chain verifies with the unchanged recipe; anon can't read tool/frame_links of a private project; anon sees them via `public_entries` once published; no `owner_id`; Ride of Your Life (preview) still verifies.
- Test writes (preview only): project "Phase 3 check" (5 entries, made-up frame link `https://frames.invalid/humainhand-test/frame-1.png`), plus 2 entries in an earlier "Phase 3 check" project from the run that hit the regex bug. Both left **private**.
- Browser check with headless Microsoft Edge (signed out): `/p/<test slug>` desktop screenshot shows the badge (verified, 5 entries), PT dates, "+1 min since #4", day heading, tool tags, the frame-link text fallback, and "no diff" between prompt, edit and note. Print to PDF: test project 3 pages, Ride of Your Life (preview) **4 pages**, no blank pages. Headless Edge can't lay out narrower than 496 px, so the phone layout check is Cody's.
- Not checked by me: the signed-in project page and the "+ Log a step" form in a browser (needs a signed-in session).

## Cost note (Phase 3)
Still only the Amplify Basic-plan app and backend. No S3 (frame images are links to images hosted elsewhere), Lambda, domains or other billable services. Builds this phase: 3 preview (CLI).

## Production (2026-12-08, Cody said "push now")
- `git merge --ff-only phase-3` into `main`, `npm run build` ✓, `git push origin main` (`4a2957b..afab108`, includes `f3cb6b3` and the 7 Phase 3 commits). `phase-3` itself was not pushed.
- The push deployed production: deployment `425374zf26` succeeded (watched with `aws amplifygen3 deployment get --id 425374zf26 -e production --watch`).
- `aws amplifygen3 migration list --env production` → 4 applied, 0 pending (both Phase 3 migrations applied in `425374zf26`).
- Read-only checks, nothing written to production: `/`, `/projects`, `/p/8bcf353b434e` 200; the demo chain verifies with `lib/chain.ts` (2 entries); `public_entries` now returns `tool` / `frame_links`; only "Ride of Your Life" is published; access control off (public). Headless Edge screenshot of the demo: "✅ Verified: chain intact (2 entries)", human edit share 9.2%, "Time span: under 1 minute", first/last logged Dec 8, 2026 · 2:48 PM PT.

# Phase 4 (2026-12-09): landing page, JSON export, /verify, QR on the PDF

Skill files used: `aws agent-toolkit list-installed-skills` → `aws-amplify` `SKILL.md`; `references/deployment-deploy.md` (a CLI deploy outside production runs against the environment's `source-upload` branch), `references/backend-environments.md` (a pushed git branch gets its own new database), `references/core-git.md` (branch tracking), `references/backend-auth-grants-rls.md` (export reads through the existing anon views; no new grants). No conflicts between the skill and the spec.

## Start-of-phase check
- Folder OK, on `main`. Unpushed: `20404d9` (Phase 3 log only). Phase 3 and `f3cb6b3` are on `origin/main` and live: production `/`, `/p/8bcf353b434e`, preview `/`, preview demo `/p/a2bb4087f1d8` all 200.
- Work on branch **`phase-4`** (not pushed).
- **How preview gets deployed:** `aws amplifygen3 deploy` (CLI upload of the working tree to `preview`, shared `source-upload` database that holds the preview demo). Pushing `phase-4` would also deploy preview, but on a new, empty branch database (no demo, one more branch). Same choice as Phase 3.
- Landing page before: a centered title, one paragraph, "Sign in" / "Sign up". Same signed in and signed out.

## App changes
- **Landing page** (`app/page.tsx`, static, no database reads): Cody's story copy from the spec, 3-step "How it works", honest labels, "Built on AWS", footer with the disclaimer, `/verify` link, hackathon line and GitHub link. Headings in order (h1 → h2), black/white contrast.
  - **Signed in:** the same landing page, with "My projects" as the main button and in the top-right link (simpler than a redirect; the page stays static, only a client session check swaps the buttons).
  - **"See a sample proof"** is the relative link `/p/8bcf353b434e`. **Spec difference:** preview has its own database whose seeded demo is `/p/a2bb4087f1d8`, so on a `preview-` host the button swaps to that slug (otherwise it would 404 on preview).
- **JSON export** (`lib/proofExport.ts`, `components/DownloadJson.tsx`): "Download JSON" on the public proof page, and on the owner's project page **only while it's published**. It always reads through the signed-out `public_projects` / `public_entries` views (the same as the proof page), so an unpublished project can't be exported, even by its owner. Built in the browser, Blob download, filename `humainhand-<title>-<slug>.json`.
  - Format: `format: "humainhand-proof"`, `format_version: 1`, `project {title, public_slug, proof_url, created_at}`, `exported_at` (not hashed), `entries[]` in seq order with `seq, entry_type, source_label, tool, content, note, frame_links, created_at, content_hash, prev_hash, chain_hash`, `hash_recipe`, `disclaimer`. No `owner_id`, ids or emails.
  - Timestamps are written with `canonicalTimestamp()` from `lib/chain.ts`, i.e. exactly the string the hash uses.
  - `hash_recipe` text in the file:
    ```
    Process entries in seq order (1, 2, 3, ...). All strings are UTF-8. Hex output is lowercase. Concatenation has no separator.
    content_hash = hex(SHA-256(content))
    prev_hash = chain_hash of the previous entry; for seq 1 it is 64 zeros ("0000...0000").
    chain_hash = hex(SHA-256(prev_hash + content_hash + created_at))
    created_at is used exactly as written in this file: UTC, YYYY-MM-DDTHH:MM:SS.ffffffZ (always 6 fractional digits, literal T and Z).
    The chain is intact when every content_hash, prev_hash and chain_hash matches the recomputed value.
    ```
- **`/verify`** (`app/verify/page.tsx` static, `components/VerifyTool.tsx`): drop, choose or paste an export; recomputes with `verifyChain()` from `lib/chain.ts`; "✅ Verified: chain intact (n entries)" or "❌ Chain broken at entry #k" with reasons. Nothing uploaded. Linked from the landing footer and from the proof page under "Download JSON" ("Download the JSON and check it yourself.").
- **Optional text match: done** ("Check a text" tab on `/verify`): paste text, SHA-256 compared with the loaded export's `content_hash` values → "Matches entry #n, logged on <PT date>" or "No match". Works from a loaded JSON export only (not by slug), to keep it small.
- **QR code** (`components/PrintQr.tsx`): print-only (hidden on screen), right side of the proof page's print header, 2.8 cm, black on white, 4-module quiet zone, error correction M, caption "Scan to open the live proof page". Links to `<page origin>/p/<slug>` (production URL on production, preview URL on preview). Inline SVG, no network calls.
- README: new features, "Verify a proof yourself" steps.

## Libraries
- `qrcode-generator` 2.0.4, **MIT** (Kazuhiko Arase), no runtime dependencies.

## Local checks (2026-12-09)
- `npm run build` ✓ (`/` and `/verify` prerendered static). `npm run lint` (ESLint) ✓ clean. The Amplify database lint still needs Docker: not run.
- `npm test` **14/14** (9 earlier + 5 new in `tests/proof-export.test.ts`: public fields and canonical timestamps, no `owner_id`, the recipe text reproduced with Node `crypto`, export → parse → verify passes, one changed character → "broken at #2", filename).
- `node scripts/check-phase4.mjs` (read-only) with the local site and the **production** backend's public key (reads only, nothing written): **18/18** — landing copy, disclaimer, hackathon line, GitHub and `/verify` links; `/verify` shows the recipe; the production demo `8bcf353b434e` exports signed out, verifies (2 entries), canonical timestamps, recipe + disclaimer, no owner/id/email fields, one changed character detected; an unknown well-formed slug can't be exported; anon sees only published projects.
- Headless Edge screenshots of `/` and `/verify` look right. The proof page print/QR can't be checked locally (the cloud backend only allows its own site origin), so that's checked on preview.

## Preview (2026-12-09, Cody approved the CLI deploy and one throwaway account)
- `aws amplifygen3 app list` (credentials), then `aws amplifygen3 deploy` (preview, `source-upload` database) → deployment `j23mlmwl64` succeeded in 41s; "0 applied, 4 skipped" migrations; backend `/health` 200; site 200. `phase-4` not pushed.
- `aws amplifygen3 backend info -e preview --output json` (URL + publishable key, not printed), then `node scripts/check-phase4.mjs` with `SITE_URL` = preview, `DEMO_SLUG=a2bb4087f1d8`, `CHECK_ENV=preview` and a random throwaway password: **21/21 pass**. On top of the 18 read-only checks: a new test project published → exported and verified; after unpublish the same slug (`683876ebb636`) can't be exported signed out and `public_entries` returns nothing.
- Throwaway user deleted: `aws amplifygen3 backend user delete --env preview --email <test email> --yes`. Its project "Phase 4 export check" (1 entry) stays in preview, **private** (append-only).
- Headless Edge, signed out, `/p/a2bb4087f1d8`: screen shows "Download / Print PDF", "Download JSON", "Download the JSON and check it yourself." and "✅ Verified: chain intact (2 entries)"; QR hidden on screen. `--print-to-pdf`: **4 pages** (same as Phase 3). Page 1's content stream has ~2,870 vector path operations vs ~200 on the other pages (the QR modules); no PDF renderer here, so the visual look and the phone scan are Cody's checks.
- Cost: still only the Amplify Basic plan. Builds this phase so far: 1 preview (CLI).
- Cody checked preview in his browser (landing copy, print + QR, JSON + /verify): "preview looks good".

## Production (2026-12-09, Cody said "Yes, push it")
- `git merge --ff-only phase-4` into `main`, `npm run build` ✓, `git push origin main` (`afab108..bd36ac2`: `20404d9` + the 6 Phase 4 commits). `phase-4` itself was not pushed.
- The push deployed production: deployment `jklv2z52f1` succeeded (`aws amplifygen3 deployment list --env production`, then `aws amplifygen3 deployment get --id jklv2z52f1 -e production --watch`; `references/core-git.md`, `references/deployment-deploy.md`). `aws amplifygen3 migration list --env production`: the same 4 migrations, nothing new.
- Read-only checks, **nothing written to production**: `/`, `/verify`, `/projects`, `/p/8bcf353b434e` 200; `node scripts/check-phase4.mjs` (read-only part, `SITE_URL=https://humainhand.amplify.app`, `DEMO_SLUG=8bcf353b434e`) **18/18**; headless Edge screenshot of the demo shows "Download JSON", "check it yourself" and "✅ Verified: chain intact (2 entries)".

## Cost note (Phase 4)
Still only the Amplify Basic-plan app and backend. No S3, Lambda, domains, Bedrock or other billable services; the QR code is made in the browser. Builds this phase: 1 preview (CLI), 1 production (git push).

# Phase 5 (2026-12-09): judge-ready docs, proof screenshots, polish

Skill files used: `SKILL.md`; `references/backend-environments.md` (free plan: an unused backend pauses after 7 days; `backend resume`), `references/backend-available.md` (pausing/resume), `references/getting-started.md` (prerequisites: Node.js 22.12+ with a backend, AWS CLI v2 latest), `references/deployment-deploy.md`. `aws amplifygen3 backend resume help` confirmed `--app`.

## Start
- Branch **`phase-5`** from `main` at `78061d2` (the unpushed Phase 4 log commit). `aws agent-toolkit list-installed-skills` still lists **aws-amplify** for Claude Code (`~/.claude/skills/aws-amplify/SKILL.md`). AWS CLI 2.43.5, Node 24.14.

## Changes
- **README rewritten for judges:** pitch, link table (live app, sample proof, `/verify`, video and article "coming soon"), why it exists, "Try it in 60 seconds", features, how the proof works (what is and isn't hashed), any-SHA-256-tool steps, honest limits, Mermaid architecture, the `aws amplifygen3` commands the skill drove, run/deploy/seed, Basic-plan pause + `aws amplifygen3 backend resume --app humainhand`, MIT. Screenshots embedded.
- **`docs/agent-toolkit-proof/`:** images 01–04 were rendered from real command output on Cody's PC (not window screenshots), with the raw output saved as `01-list-installed-skills.txt`, `02-skill-file.txt`, `03-agent-skills.txt`; 04 is rendered from BUILD_LOG.md lines 30–124. Before committing I checked them: 01's .txt matches `aws agent-toolkit list-installed-skills` as run earlier this session (28 skills, aws-amplify at `~/.claude/skills/aws-amplify/SKILL.md`; the image shows 3 and says "25 more"); 02 matches the installed `SKILL.md` first 25 lines; 03's image matches its .txt (a `claude -p` run I didn't see); every line in 04 exists in BUILD_LOG.md. The folder README says how they were made.
- Added two real Win+Shift+S captures from Dec 8 (`00-real-capture-aws-amplify-skill-2026-12-08.png`: the aws-amplify entry of `list-installed-skills`; `00-real-capture-toolkit-installed-2026-12-08.png`: Claude Code's toolkit install summary, 28 skills, aws-mcp entry, update hook). The date comes from the file names; the files were copied in on Dec 9 and have no capture-date metadata. Before committing, the top 6 pixel rows of the toolkit-install capture were cropped (a cut-off line with part of the AWS account number) and the unpushed commit was amended, so the uncropped image never reached GitHub.
- **Stranger test (Cody, on preview, incognito):** passed: fresh sign-up → project → 2 steps with "+ Log a step" → publish → share link opened in another browser shows ✅. No copy or UX fixes needed.
- **`docs/screenshots/`** (7 images), captured from preview by `scripts/capture-screenshots.mjs` (headless Edge over the DevTools protocol, Node built-ins only, read-only): `landing.png` (full page), `proof-page.png` (✅ badge), `verify-pass.png` and `verify-fail.png` (a real export saved as a file and loaded through the file input; the changed copy reports "❌ Chain broken at entry #2 · content hash mismatch"), `print-qr.png` (print media emulated at A4 width: page 1 with the QR top right), `phone-landing.png` and `phone-proof.png` (390 px phone emulation).
- **`/verify?p=<slug>`** and a "load a published proof by its link" field: builds the export with the same public views as Download JSON (`lib/publicProof.ts`, shared by both). No auth or rule changes. The page says a downloaded file is the fully independent check.
- **Polish:** page titles via a title template and per-route `layout.tsx` metadata (`/projects` is `noindex`); the proof page sets "<song> · Proof of creative process · HumAInHand" in the browser; Open Graph + Twitter `summary_large_image` card with a static `public/og.png` (1200×630, text only, no logos); `app/icon.svg` "H" favicon replaces the default Next.js logo `favicon.ico`; removed the unused template logos in `public/` (`next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`); friendly `app/not-found.tsx` and a clearer "proof not available" message (links home and to `/verify`); visible `:focus-visible` outline everywhere (including the file drop zone). Alt text (frame images) and badge contrast (dark green/red on light tint, icon + words) were already fine.
- No new dependencies. No schema, RLS, grant or hash-recipe changes.

## Checks
- `npm run build` ✓, `npm run lint` ✓ clean, `npm test` 14/14.
- `aws amplifygen3 deploy` (preview) → deployment `m6wr1josex` succeeded in 32s, "0 applied, 4 skipped" migrations, `/health` 200.
- `node scripts/check-phase4.mjs` (read-only) on preview: 18/18. `/og.png` 200 (image/png), `/icon.svg` 200, unknown path 404 with the new page; proof page has `og:title`, `og:image`, `twitter:card`.
- **Spec differences:** (1) the spec says each entry's hash covers "content, type, timestamp and the previous hash". The trigger hashes **content, timestamp and previous hash only**; entry type, source label, tool, note and frame links are append-only but not hashed. The README says exactly that (no recipe change). (2) Phone screenshots were made with phone emulation instead of waiting for Cody; he can replace them with real phone shots under the same names. (3) The share card on a proof link is generic ("Proof of creative process"), not per song: a per-song title would need a server-side database read for every link preview.

## Production (2026-12-09, Cody said "Yes, push it")
- `git merge --ff-only phase-5` into `main`, `npm run build` ✓, `git push origin main` (`bd36ac2..afb4c7f`: `78061d2` + the 6 Phase 5 commits; the account-number crop was amended in before the push, so the uncropped capture never reached GitHub). `phase-5` itself was not pushed.
- The push deployed production: deployment `12tsb6salb` succeeded (`aws amplifygen3 deployment list --env production`, `aws amplifygen3 deployment get --id 12tsb6salb -e production --watch`). No new migrations.
- Read-only checks, **nothing written to production**: `node scripts/check-phase4.mjs` (read-only part) **18/18**; `/`, `/verify`, `/verify?p=8bcf353b434e`, `/p/8bcf353b434e`, `/og.png`, `/icon.svg` 200, unknown path 404; proof page has `og:image` = `https://humainhand.amplify.app/og.png` and `twitter:card` = `summary_large_image`.
- GitHub repo page (headless Edge): README renders with the link table, screenshots, recipe and command tables. The Mermaid block showed "Unable to render rich display" with no parse error in headless Edge (GitHub draws Mermaid in a separate frame); Cody to confirm it in a normal browser.

## Cost note (Phase 5)
Still only the Amplify Basic-plan app and backend; no new AWS resources, no new dependencies. Builds this phase: 1 preview (CLI), 1 production (git push).

# Phase 6 (2026-12-09): submission assets + cleanup push

No new features; no database, hash-recipe or data changes; nothing written to production.

## Changes
- Branch **`phase-6`** from `main` at `9b517fb` (the unpushed Phase 5 production log entry, included in this push).
- README: the hash-recipe code block no longer scrolls sideways on GitHub (`created_at` format on its own line, same meaning); the seed example puts each variable on its own line for the same reason.
- `docs/submission/VIDEO_SCRIPT.md`: recording rules, 9-segment shot list with voiceover, word counts per segment (340 words ≈ 2:16 of speech, ~2:30–2:35 with on-screen pauses), accuracy notes (hash scope, claim wording).
- `docs/submission/ARTICLE_DRAFT.md`: Builder Center draft, 885 words (body, excluding placeholders). Facts come from this log and git history: the integrity test where the server overwrote a fake `created_at`/hashes/seq (stored seq 4), the canonical-timestamp issue, the Postgres regex-bound bug, the 11 → 4 page print fix, the branch-database tip from `references/backend-environments.md`. Unknowns are `[CODY: ...]` placeholders.
- `docs/submission/CHECKLIST.md`: submission-day tick list.
- Usage for the article's cost section, read-only: `aws amplifygen3 branch get --name production --env production --output json` (9.2 MB storage, 0.56 BCU-hours this month, sampled Dec 9 15:05 PT) and `--name source-upload --env preview` (9.2 MB, 0.62 BCU-hours); `aws freetier get-account-plan-state` → `FREE`, `ACTIVE`.

## Checks (preview)
- `npm run build` ✓. `aws amplifygen3 deploy` (preview) → deployment `9xwbl94iig` succeeded in 27s, no new migrations. Read-only: `/`, `/verify`, `/p/a2bb4087f1d8`, `/og.png`, `/icon.svg` 200, unknown path 404; `node scripts/check-phase4.mjs` (read-only part) 18/18.

## Production (2026-12-09, Cody said "Yes, push it")
- `git merge --ff-only phase-6` into `main`, `npm run build` ✓, `git push origin main` (`afb4c7f..d0ff572`: `9b517fb` + the 3 Phase 6 commits). `phase-6` itself was not pushed.
- The push deployed production: deployment `8s38q0jp8y` succeeded (`aws amplifygen3 deployment list --env production`, `aws amplifygen3 deployment get --id 8s38q0jp8y -e production --watch`). No new migrations.
- Read-only checks, **nothing written to production**: `/`, `/verify`, `/p/8bcf353b434e` 200; `/og.png` 200 `image/png`; `/icon.svg` 200 `image/svg+xml`; unknown path 404; `node scripts/check-phase4.mjs` (read-only part) 18/18; headless Edge screenshot of the demo shows "✅ Verified: chain intact (2 entries)".
- Cody confirmed in his own browser that the README's Mermaid architecture diagram renders on GitHub.
- Cost (Phase 6): Basic plan only, no new AWS resources or dependencies. Builds: 1 preview (CLI), 1 production (git push).