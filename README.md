# HumAInHand

HumAInHand is a tamper-evident creative journal for creators who use AI tools. It logs lyric drafts, revisions, video prompts and edits with server-set timestamps, SHA-256 content hashes and a per-project hash chain. Entries are append-only: once something is logged, nobody (including you) can edit or delete it, and changing any past entry would break every chain hash after it.

Built for the AWS **"Amplify Your Ideas"** hackathon: **#personal-expression**

**Live URL:** https://humainhand.amplify.app (preview: https://preview-ps5e--humainhand.amplify.app)

**Demo proof page, _Ride of Your Life_:** https://humainhand.amplify.app/p/8bcf353b434e (preview copy: https://preview-ps5e--humainhand.amplify.app/p/a2bb4087f1d8)

## Features

- **Append-only journal:** server timestamps, SHA-256 content hashes, per-project hash chain
- **Diff timeline:** line and word diffs between consecutive entries, plus a pinned "AI starting draft → final" comparison
- **Verify chain in the browser:** every hash recomputed with Web Crypto ([`lib/chain.ts`](lib/chain.ts))
- **Public read-only proof pages** at `/p/<slug>`: timeline, hash table, human edit share summary, verify button
- **Print / PDF:** a clean print stylesheet; use the browser's "Save as PDF"
- **Video prompt and edit entries** with an optional "Tool used" tag and up to 3 frame links (https image links shown as thumbnails; append-only but not part of the hash)
- **Auto-verify badge** on proof pages: the chain is checked in your browser as the page loads
- **Quick "Log a step"**: paste, tap a type and a source, save, in seconds on phone or desktop
- **Clear dates and time span:** every entry in Pacific Time, "+2 days 4 h" since the previous entry, day-by-day grouping

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind CSS), [`diff`](https://www.npmjs.com/package/diff)
- AWS Amplify Gen 3: hosting, backend PostgreSQL, built-in email + password auth, Data API
- Built with Claude Code and the AWS Agent Toolkit **aws-amplify** skill (see [BUILD_LOG.md](BUILD_LOG.md))

## How the chain works

For every new entry the database (not the browser) sets:

- `created_at`: server time
- `content_hash` = SHA-256(content)
- `prev_hash`: the previous entry's `chain_hash` in the same project, or 64 zeros for the first entry
- `chain_hash` = SHA-256(`prev_hash` + `content_hash` + `created_at` as `YYYY-MM-DDTHH:MM:SS.ffffffZ` in UTC)

Triggers refuse every UPDATE, DELETE and TRUNCATE on entries. See [`migrations/`](migrations/).

## How public access is secured

- Projects are private by default. Only the owner can publish or unpublish, and only published projects are readable signed out.
- Signed-out visitors read through two read-only views (`public_projects`, `public_entries`, `security_invoker`) on top of row-level-security policies limited to `is_public`. Column grants mean `owner_id` is never readable signed out.
- Signed-out visitors can't insert, update or delete anything. The share slug is random, server-set and never changes.

## Local development

Prerequisites: Node.js 22.12+ (the scripts and tests need Node 24), npm, AWS CLI v2 (latest) signed in, and Docker Desktop or Finch for the local backend.

```bash
npm install
aws amplifygen3 local run      # local backend + Next.js dev server
npm test                       # hash-chain unit tests
```

Without Docker, deploy to the preview environment instead: `aws amplifygen3 deploy`.

### Seed the demo project (one-time)

Sign up a demo account on the target site first. Then, from the repo folder:

```powershell
$env:SEED_EMAIL = "demo@example.com"; $env:SEED_PASSWORD = "<the demo password>"
node scripts/seed-ride-of-your-life.ts --env preview --dry-run   # show the plan
node scripts/seed-ride-of-your-life.ts --env preview             # or --env production
```

The lyrics live in [`scripts/seed-data/ride-of-your-life.json`](scripts/seed-data/ride-of-your-life.json). The script refuses to run twice for the same account, because entries can't be deleted.

## Honest note

HumAInHand records **what was logged and when**, using server timestamps and a hash chain. It does not by itself prove who wrote the content. The human edit share is a text-change measure, not proof of authorship.

## License

[MIT](LICENSE)
