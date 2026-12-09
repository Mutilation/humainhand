# HumAInHand: demo video script (~2:30, hard max under 3:00)

## Recording rules (read first)

- **Public on YouTube.** Judges stop watching at 3:00, so aim for about 2:30.
- **Description:** `#AWSAmplifyCompetition` is the very first thing, then the links:
  ```
  #AWSAmplifyCompetition
  HumAInHand: a tamper-evident creative journal (#personal-expression)
  Live app: https://humainhand.amplify.app
  Sample proof: https://humainhand.amplify.app/p/8bcf353b434e
  Code (MIT): https://github.com/Mutilation/humainhand
  ```
- **Say the competition name out loud** in the first 15 seconds (segment 1).
- **No third-party logos on screen.** Blur DistroKid, YouTube, Suno, Pixverse and similar names and logos, including browser tabs and bookmarks.
- **No background music from released or distributed tracks.** Voice only, or silence.
- **Hide private details:** AWS account ID, your email address (the sign-in form and the header show it), other tabs, notifications. Use a clean browser profile at 100% zoom.
- **Use production with real data:** your live-logged song project (see "Before you record"). Don't log fake steps for the camera.

## Before you record

- Log your next real song live on production with "+ Log a step" (idea → lyrics → video), then publish its proof page. Its link replaces `[CODY: live song proof link]` below.
- Download that proof's JSON and keep it on the desktop for the /verify shot. Make a copy with one letter changed for the "chain broken" shot.
- Print the proof page to PDF (Ctrl+P → Save as PDF) and have it open for the QR shot.
- If the app was idle for 7 days: `aws amplifygen3 backend resume --app humainhand`, then wait until the site loads.

## Shot list and voiceover

Word counts are for the voiceover only. At ~150 words per minute, the total is about **2:16 of speech**. The pauses on screen (typing, clicks, the badge turning green) bring it to about **2:30**.

### 1. Intro (0:00–0:15) · 30 words
**Screen:** you on camera, or the landing page https://humainhand.amplify.app.
> This video was made for the AWS Amplify Your Ideas Competition. I'm Cody, an independent musician. I write my own lyrics, and I use AI tools for audio and video. [CODY: confirm wording]

### 2. The problem (0:15–0:35) · 44 words
**Screen:** [CODY: decide] your platform notice screenshot with every logo and name blurred, or stay on the landing page's "The problem" section.
> More and more, songs that use AI tools get flagged as "fully AI-generated", and that can cost creators royalties. Platforms ask creators to show the human part of their work. I had no easy way to show mine: the drafts, the rewrites, the dates.

### 3. What it is (0:35–0:48) · 27 words
**Screen:** landing page, scroll through "How it works".
> So I built HumAInHand, a tamper-evident journal of my creative process. Every entry gets a server timestamp and a SHA-256 fingerprint, chained to the entry before it.

### 4. Logging a step (0:48–1:12) · 47 words
**Screen:** Sign in (email hidden) → Your projects → [CODY: song title] → tap "+ Log a step" → paste text → pick type and source label → Save → the "Logged as entry #n" confirmation.
> Here's a real song I logged live, from idea to video. Each step takes seconds: paste the text, pick the type, and label the source honestly. This one was an AI starting draft. This one is my rewrite. I don't hide the AI part. I label it.

### 5. The diff timeline (1:12–1:30) · 39 words
**Screen:** Timeline tab → the "AI starting draft → final" comparison → scroll the word-level diff.
> The timeline shows what changed between versions, word by word, and puts the AI starting draft next to my final. The human edit share is a text-change measure. It's not proof of authorship, and it doesn't pretend to be.

### 6. Publish and the proof page (1:30–1:47) · 28 words
**Screen:** "Publish proof page" → "Yes, publish" → open the link in a private window → the badge turns "✅ Verified: chain intact".
> When I'm ready, I publish a read-only proof page. Anyone can open it without signing in, and the whole chain is checked right in their browser. Chain intact.

### 7. Verify it yourself, and the PDF (1:47–2:08) · 45 words
**Screen:** "Download JSON" → /verify → drop the file → ✅ → drop the copy with one changed letter → "❌ Chain broken at entry #n" → the PDF with the QR code → scan it with your phone.
> You don't have to trust my site. Download the JSON, drop it on the verify page, and every hash is recomputed on your machine. Change one letter, and it shows where the chain breaks. The PDF has a QR code back to the live page.

### 8. How it's built (2:08–2:25) · 50 words
**Screen:** README architecture diagram on GitHub → terminal: `aws agent-toolkit list-installed-skills` with **aws-amplify** visible (account ID and email hidden).
> It runs on AWS Amplify Gen 3: hosting, managed Postgres and sign-in, on the free Basic plan. The database sets every timestamp and hash, not the browser. The hash covers the text, the time and the previous entry. I built it with the Amplify skill from the AWS Agent Toolkit.

### 9. Close (2:25–2:35) · 30 words
**Screen:** the live proof page of your song, then the URL on screen: **humainhand.amplify.app**.
> HumAInHand is a tamper-evident record of what was logged and when. It doesn't prove who wrote something, but it shows the work. Try it at humainhand dot amplify dot app.

**Total voiceover: 340 words ≈ 2:16 at 150 wpm, about 2:30–2:35 with on-screen pauses.** If a take runs long, cut segment 5's last sentence and segment 3 first; those are the easiest to lose.

## Accuracy notes (don't change these in editing)

- Say "a tamper-evident record of what was logged and when". Never "legal proof" or "proves copyright".
- The hash covers **content, server timestamp and the previous entry's hash only**. Type, source label, tool, note and frame links are stored append-only but are **not** hashed. Don't say the labels are "locked into the hash".
- The human edit share is a text-change measure, not proof of authorship.
