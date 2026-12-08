# HumAInHand

HumAInHand is a tamper-evident creative journal for creators who use AI tools. It logs lyric drafts, revisions, video prompts and edits with server-set timestamps, SHA-256 content hashes and a per-project hash chain. Entries are append-only: once something is logged, nobody (including you) can edit or delete it, and changing any past entry would break every chain hash after it.

Built for the AWS **"Amplify Your Ideas"** hackathon: **#personal-expression**

**Live URL:** https://humainhand.amplify.app (preview: https://preview-ps5e--humainhand.amplify.app)

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind CSS)
- AWS Amplify Gen 3: hosting, backend PostgreSQL, built-in email + password auth, Data API
- Built with Claude Code and the AWS Agent Toolkit **aws-amplify** skill (see [BUILD_LOG.md](BUILD_LOG.md))

## How the chain works

For every new entry the database (not the browser) sets:

- `created_at`: server time
- `content_hash` = SHA-256(content)
- `prev_hash`: the previous entry's `chain_hash` in the same project, or 64 zeros for the first entry
- `chain_hash` = SHA-256(`prev_hash` + `content_hash` + `created_at` as `YYYY-MM-DDTHH:MM:SS.ffffffZ` in UTC)

Triggers refuse every UPDATE, DELETE and TRUNCATE on entries. Row-level security means each person sees only their own projects and entries. See [`migrations/`](migrations/).

## Local development

Prerequisites: Node.js 22.12+, npm, AWS CLI v2 (latest) signed in, and Docker Desktop or Finch for the local backend.

```bash
npm install
aws amplifygen3 local run      # starts the local backend + Next.js dev server
```

Without Docker, deploy to the preview environment instead: `aws amplifygen3 deploy`.

Integrity checks (preview or local only, never production; creates two throwaway test users):

```bash
AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_PASSWORD=<throwaway> node scripts/check-integrity.mjs
```

## Honest note

HumAInHand records **what was logged and when**. It doesn't prove a human wrote something. It shows the order and timing of your own process, as you logged it.

## License

[MIT](LICENSE)
