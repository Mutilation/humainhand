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
- **Landing page** at `/`: what HumAInHand is, why I built it, and a link to the sample proof
- **JSON export** of a published proof ("Download JSON" on the proof page): the full chain plus the hash recipe, made in your browser
- **`/verify` page:** drop or paste a JSON export and every hash is recomputed in your browser (nothing is uploaded); a "Check a text" tab tells you whether a text matches a logged entry
- **QR code on the printed PDF** that opens the live proof page (generated in the app, no outside service)

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind CSS), [`diff`](https://www.npmjs.com/package/diff), [`qrcode-generator`](https://www.npmjs.com/package/qrcode-generator) (MIT)
- AWS Amplify Gen 3: hosting, backend PostgreSQL, built-in email + password auth, Data API
- Built with Claude Code and the AWS Agent Toolkit **aws-amplify** skill (see [BUILD_LOG.md](BUILD_LOG.md))

## How the chain works

For every new entry the database (not the browser) sets:

- `created_at`: server time
- `content_hash` = SHA-256(content)
- `prev_hash`: the previous entry's `chain_hash` in the same project, or 64 zeros for the first entry
- `chain_hash` = SHA-256(`prev_hash` + `content_hash` + `created_at` as `YYYY-MM-DDTHH:MM:SS.ffffffZ` in UTC)

Triggers refuse every UPDATE, DELETE and TRUNCATE on entries. See [`migrations/`](migrations/).

## Verify a proof yourself

You don't have to trust this website. On any proof page, click **Download JSON**. The file (`"format": "humainhand-proof"`, `"format_version": 1`) holds the same fields the proof page shows, the entries in `seq` order, and the recipe below as `hash_recipe`. `exported_at` is not part of any hash.

The quick way: open [`/verify`](https://humainhand.amplify.app/verify) and drop the file in. To check it with any SHA-256 tool instead:

1. Take the entries in `seq` order (1, 2, 3, …). All text is UTF-8; hashes are lowercase hex; strings are joined with no separator.
2. For each entry, `SHA-256(content)` must equal `content_hash`.
3. `prev_hash` must be 64 zeros for entry 1, and the previous entry's `chain_hash` after that.
4. `SHA-256(prev_hash + content_hash + created_at)` must equal `chain_hash`. Use `created_at` exactly as written in the file (UTC, `YYYY-MM-DDTHH:MM:SS.ffffffZ`, always 6 fractional digits).
5. If every entry passes, the chain is intact. Change one character anywhere and that entry (and every `prev_hash` after it) stops matching.

For example, in a shell (`printf` keeps trailing newlines out):

```bash
printf '%s' "$CONTENT" | sha256sum                                  # = content_hash
printf '%s' "$PREV_HASH$CONTENT_HASH$CREATED_AT" | sha256sum         # = chain_hash
```

The reference code is [`lib/chain.ts`](lib/chain.ts) (used by the proof page and `/verify`); the database trigger that sets the hashes is in [`migrations/`](migrations/).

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
