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
