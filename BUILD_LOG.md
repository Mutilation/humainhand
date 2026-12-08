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
