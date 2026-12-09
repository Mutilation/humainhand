# HumAInHand: submission-day checklist

Deadline: **Fri Jan 15, 2027, 11:59 PM PST**. Target: **submitted by Thu Jan 14, 2027.**

## The app
- [ ] Live at https://humainhand.amplify.app and the sample proof https://humainhand.amplify.app/p/8bcf353b434e shows ✅ Verified (open both in a private window).
- [ ] Access control off (public): `aws amplifygen3 access-control get` says no identity provider is configured.
- [ ] Backend awake. If pages say they can't reach the server: `aws amplifygen3 backend resume --app humainhand`, then `aws amplifygen3 app get --app humainhand` until the backend shows `READY`.

## The repo
- [ ] https://github.com/Mutilation/humainhand is public, with the MIT license.
- [ ] README is judge-ready: links work, screenshots show, the architecture diagram renders, and the video and article links are filled in (no "coming soon").
- [ ] Agent Toolkit proof is in [docs/agent-toolkit-proof/](../agent-toolkit-proof/).

## The video
- [ ] Public on YouTube, under 3:00 (aim for ~2:30). Script: [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md).
- [ ] The competition is named out loud: "This video was made for the AWS Amplify Your Ideas Competition."
- [ ] `#AWSAmplifyCompetition` is the first thing in the description, followed by the app and repo links.
- [ ] No third-party logos on screen (DistroKid, YouTube, Suno, Pixverse and similar blurred) and no released or distributed music.
- [ ] No AWS account ID, email or other private details visible.

## The article
- [ ] Builder Center article published from [ARTICLE_DRAFT.md](ARTICLE_DRAFT.md), 500+ words, every [CODY: ...] placeholder filled or removed.
- [ ] Tagged **#personal-expression**.
- [ ] Links to the app, the repo and the video.

## The submission
- [ ] Form completed: category **Personal Expression**, all links (app, repo, video, article), and an entry description.
- [ ] Submitted by **Thu Jan 14, 2027**.

## After submitting (through judging, Feb 12, 2027)
- [ ] Open the app and the sample proof every 3–4 days. On the Basic plan the backend pauses after 7 days without use; visiting it counts as use. If it paused: `aws amplifygen3 backend resume --app humainhand`.
