# HumAInHand

**A tamper-evident creative journal that proves the human work behind AI-assisted art.**

Built for the AWS **"Amplify Your Ideas"** hackathon · Category: **Personal Expression** (#personal-expression)

| | |
|-|-|
| **Live app** | https://humainhand.amplify.app |
| **Sample proof** (no sign-in) | https://humainhand.amplify.app/p/8bcf353b434e |
| **Verify a proof** | https://humainhand.amplify.app/verify |
| **Demo video** | [Watch on YouTube](https://www.youtube.com/watch?v=wi04AWVNTMU) |
| **Builder Center article** | coming soon |

![Landing page](docs/screenshots/landing.png)

## Why it exists

I'm Cody, an independent musician. I write my own lyrics, often starting from an AI draft and rewriting it until it's mine. More and more, songs that use AI tools get flagged as "fully AI-generated", and that can cost creators royalties. I had no easy way to show the human work behind a song, so I built a journal that records it as I go.

## Try it in 60 seconds

1. Open the [sample proof](https://humainhand.amplify.app/p/8bcf353b434e). The badge turns **✅ Verified: chain intact**, checked in your browser.
2. Click **Download JSON**.
3. Open [/verify](https://humainhand.amplify.app/verify) and drop the file in: **✅ Verified**.
4. Change one letter of any `content` in the file and drop it in again: **❌ Chain broken at entry #n**.

| Proof page | /verify: intact | /verify: one letter changed |
|-|-|-|
| ![Proof page](docs/screenshots/proof-page.png) | ![Verify pass](docs/screenshots/verify-pass.png) | ![Verify fail](docs/screenshots/verify-fail.png) |

## Features

- **Append-only journal:** lyric drafts, revisions, video prompts, video edits and notes, each labelled *My own writing*, *AI-generated starting point* or *Mixed*. Nothing can be edited or deleted.
- **Quick "+ Log a step"** on phone or desktop.
- **Diff timeline:** how each version changed, plus a pinned "AI starting draft → final" comparison and a human edit share.
- **Public proof pages** (`/p/<slug>`): read-only, no sign-in, auto-verified in the browser.
- **Print / PDF** with a QR code back to the live proof page.
- **JSON export** of a published proof, and **`/verify`** to check it (or a text) in the browser. Nothing is uploaded.

| Printed PDF, page 1 (QR top right) | Phone |
|-|-|
| ![Print layout with QR code](docs/screenshots/print-qr.png) | ![Phone: proof page](docs/screenshots/phone-proof.png) |

## How the proof works

For every new entry, the **database** (not the browser) sets the time and the hashes, in a trigger:

```
content_hash = SHA-256(content)
prev_hash    = previous entry's chain_hash, or 64 zeros for entry #1
chain_hash   = SHA-256(prev_hash + content_hash + created_at)
created_at   = server time in UTC, as "YYYY-MM-DDTHH:MM:SS.ffffffZ"
```

- **Hashed:** the content, the server timestamp, and the link to the previous entry. Changing, removing or backdating any past entry breaks every `chain_hash` after it.
- **Stored append-only but not hashed:** entry type, source label, tool, note and frame links. The database refuses every UPDATE, DELETE and TRUNCATE on entries, but these fields aren't in the hash, so a copy of the JSON can't prove them on its own.
- **Verification runs in your browser** with Web Crypto, using one shared recipe: [`lib/chain.ts`](lib/chain.ts). The trigger is in [`migrations/`](migrations/).

### Verify a proof yourself (any SHA-256 tool)

Every JSON export carries the recipe as `hash_recipe`, with `created_at` already written in the exact hashed form. Take the entries in `seq` order, then check:

1. `SHA-256(content)` = `content_hash` (UTF-8, lowercase hex).
2. `prev_hash` = 64 zeros for entry 1, then the previous entry's `chain_hash`.
3. `SHA-256(prev_hash + content_hash + created_at)` = `chain_hash` (no separators).

```bash
printf '%s' "$CONTENT" | sha256sum                            # = content_hash
printf '%s' "$PREV_HASH$CONTENT_HASH$CREATED_AT" | sha256sum   # = chain_hash
```

## Honest limits

HumAInHand records **what was logged and when**, using server timestamps and a hash chain. It does not by itself prove who wrote the content. The human edit share is a text-change measure, not proof of authorship. AI drafts are labelled as AI.

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>Next.js app<br/>Web Crypto verify"] -->|HTTPS| H["Amplify Hosting<br/>(Gen 3)"]
  B -->|"Data API<br/>publishable key"| D["Amplify Gen 3 backend<br/>Data API"]
  B -->|sign in / sign up| A["Amplify auth<br/>email + password"]
  D --> P[("Managed PostgreSQL<br/>projects, entries<br/>hash-chain trigger")]
  A -.->|"auth.uid()"| P
  P --> V["public_projects / public_entries<br/>read-only views"]
  V -->|"signed out: published only,<br/>owner_id never exposed"| B
```

- **Owners** read and write only their own rows (row-level security on `auth.uid()`).
- **Signed-out visitors** read published projects only, through two read-only views; column grants keep `owner_id` out of reach. They can't write anything.
- No custom API: Amplify Hosting serves the Next.js app (landing and `/verify` are static), and the browser talks to the Data API directly.

## Built with the AWS Agent Toolkit

Built with Claude Code and the AWS Agent Toolkit **aws-amplify** skill (Amplify Gen 3). Proof that the skill was installed and used: [docs/agent-toolkit-proof/](docs/agent-toolkit-proof/). Every step is logged in [BUILD_LOG.md](BUILD_LOG.md).

Commands the skill drove:

| Command | Used for |
|-|-|
| `aws amplifygen3 local init` / `local migration create` | project setup, schema migrations |
| `aws amplifygen3 deploy` | preview deploys (CLI upload) |
| `aws amplifygen3 deploy -e production`, `app edit --git … --git-branch main` | first production deploy, then GitHub: pushes to `main` deploy production |
| `aws amplifygen3 deployment get --id … --watch`, `deployment list` | watching deploys |
| `aws amplifygen3 backend info`, `migration list`, `env get` | backend URL/key, migration state, branch tracking |
| `aws amplifygen3 backend user delete` | removing throwaway test accounts |

## Run locally and deploy

**Prerequisites:** Node.js 22.12+ (the scripts and tests use Node 24), npm, AWS CLI v2 (latest; 2.35+) signed in, Docker Desktop or Finch for the local backend.

```bash
npm install
aws amplifygen3 local run      # local backend + Next.js dev server
npm test                       # hash-chain and export unit tests
npm run build
```

- **Preview:** `aws amplifygen3 deploy` uploads the working tree to the `preview` environment.
- **Production:** push to `main` (GitHub is connected; pushes to `main` deploy production).

**Seed the demo project (one-time):** sign up a demo account on the target site, then:

```powershell
# Set these in your shell only; never commit them.
$env:SEED_EMAIL = "demo@example.com"
$env:SEED_PASSWORD = "<the demo password>"
node scripts/seed-ride-of-your-life.ts --env preview --dry-run
node scripts/seed-ride-of-your-life.ts --env preview      # or --env production
```

**Basic (free) plan note:** the backend pauses after 7 days without use. Bring it back with:

```bash
aws amplifygen3 backend resume --app humainhand
```

## License

[MIT](LICENSE)
