# HumAInHand: a tamper-evident journal for the human work behind AI-assisted songs

*Draft for the AWS Builder Center. Edit freely; keep the accuracy notes at the end.*

## Overview

HumAInHand is a creative journal for people who make art with AI tools. I log each lyric draft, revision, video prompt and edit as I work. The database stamps every entry with the server time and a SHA-256 fingerprint and chains it to the entry before it, so the history can't be quietly changed or backdated. When a song is done, I publish a read-only proof page that anyone can open, check and print, with no sign-in.

I built it for the AWS "Amplify Your Ideas" hackathon in the **#personal-expression** category.

## Why it matters

I'm Cody, an independent musician. I write my own lyrics, often starting from an AI draft and rewriting it until it's mine. More and more, songs that use AI tools get flagged as "fully AI-generated", and that can cost creators royalties. [CODY: one or two sentences about your own experience, if you want to share it] I had no easy way to show the human work behind a song.

I don't hide that I use AI. HumAInHand labels every entry honestly as *My own writing*, *AI-generated starting point* or *Mixed*. What I want to show is everything around the AI draft: the rewrites, the choices and the edits, with dates. [CODY: optional, one sentence on what this means to you as a creator]

## How it works

The app is Next.js on **AWS Amplify Gen 3**: hosting, a managed PostgreSQL database and built-in email and password sign-in, all on the free Basic plan. The browser talks to the database through Amplify's Data API with a publishable key, and row-level security decides who sees what.

The core is a Postgres trigger. On every new entry it overwrites whatever the client sent for the id, owner, `created_at`, `seq` and the hashes, then sets:

- `content_hash = SHA-256(content)`
- `prev_hash` = the previous entry's `chain_hash` (64 zeros for the first entry)
- `chain_hash = SHA-256(prev_hash + content_hash + created_at)`

The chain covers the **content, the server timestamp and the previous hash**. The entry type, source label, tool, note and frame links are stored append-only but aren't part of the hash. Entries can't be edited or deleted: there are no UPDATE or DELETE grants, and triggers refuse UPDATE, DELETE and TRUNCATE as a second layer.

On top of that:

- A **diff timeline** shows how each version changed, word by word, with the AI starting draft pinned next to the final.
- **Public proof pages** read through two read-only views limited to published projects. Column grants keep the owner id out of reach for signed-out visitors.
- The proof page **verifies the chain in your browser** with Web Crypto, using the same recipe file as everything else (`lib/chain.ts`).
- **Download JSON** exports the whole chain plus the recipe, and the **/verify** page recomputes every hash locally. Change one letter and it reports where the chain breaks. You can also check it with any SHA-256 tool.
- The **printed PDF** carries a QR code back to the live proof page, generated in the browser.

## Aha moment

[CODY: confirm or replace] The moment it clicked was the first integrity test. The test script tried to insert an entry with a fake `created_at`, fake hashes and a fake sequence number. The database ignored all of it and stored its own values (the test log shows it stored seq 4 with the real server time). That's when I understood that the timestamps have to be set by the server. If the browser could pick the time, anyone could backdate a draft, and the chain would only prove that the lie was consistent.

## Tip for others

Install the Amplify skill from the AWS Agent Toolkit before you start:

```
aws agent-toolkit add-skill --skill-name aws-amplify
```

My agent used it for every `aws amplifygen3` step: setup, migrations, deploys and branch tracking. It also knew things I didn't: a pushed git branch gets its own new, empty database, so I deploy preview with `aws amplifygen3 deploy`, which keeps the preview data. To save Basic-plan builds, run `npm run build` locally, test on preview, and push `main` (production) only when preview passes. With Docker, `aws amplifygen3 local run` needs no cloud build at all.

## Lessons learned

- **Review what the agent writes.** A database check used a regex bound of 492, but Postgres caps bounds at 255, so saving entries with frame links failed on preview. A new migration fixed it; the applied one was never edited. The first print layout ran to 11 pages with a blank first page; it's 4 now. And when the agent checked the docs against the database trigger, it flagged that my own spec said the entry type was hashed. It isn't, and the README now says so.
- **Timestamps are a format problem too.** Postgres returns `.39` for `.390000`, so the browser verifier has to rebuild the exact string the database hashed before anything matches.
- **Plan for the 7-day pause.** On the Basic plan, a backend nobody uses for 7 days is paused. `aws amplifygen3 backend resume --app humainhand` brings it back.
- **Scope down.** No file storage (frame images are links), no server functions, no paid services. [CODY: add your own lesson]

## Cost to run

HumAInHand runs on the Amplify **Basic plan at $0 a month**. Read-only usage on Dec 9, 2026: production's database used 9.2 MB of storage and 0.56 backend capacity unit-hours so far this month, and preview 9.2 MB and 0.62. [CODY: update these numbers before publishing]

## Links

- Live app: https://humainhand.amplify.app
- Sample proof: https://humainhand.amplify.app/p/8bcf353b434e
- Code (MIT): https://github.com/Mutilation/humainhand
- Agent Toolkit proof: https://github.com/Mutilation/humainhand/tree/main/docs/agent-toolkit-proof
- Demo video: https://www.youtube.com/watch?v=wi04AWVNTMU

HumAInHand is a tamper-evident record of what was logged and when. It doesn't by itself prove who wrote the content.

---

*Word count (article body, excluding this line and the [CODY] placeholders): 885 words*

<!-- Accuracy notes for editing: say "a tamper-evident record of what was logged and when"; never "legal proof" or "proves copyright". The hash covers content, server timestamp and previous hash only. -->
