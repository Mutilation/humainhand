# AWS Agent Toolkit proof

HumAInHand was built with Claude Code and the AWS Agent Toolkit **aws-amplify** skill (Amplify Gen 3). These images show the skill installed on the build PC and in use. The step-by-step record of what the skill guided, with every `aws amplifygen3` command, is in [BUILD_LOG.md](../../BUILD_LOG.md).

## Real screen captures (Win+Shift+S)

Two real screen captures from the build PC, taken on Dec 8, 2026 (the date is in the file names; the files themselves carry no capture date). The toolkit-install capture had its top 6 pixel rows cropped off, to remove a cut-off line showing part of an AWS account number; nothing else was changed.

| Image | What it shows |
|-|-|
| [00-real-capture-aws-amplify-skill-2026-12-08.png](00-real-capture-aws-amplify-skill-2026-12-08.png) | The **aws-amplify** entry in the output of `aws agent-toolkit list-installed-skills`: agent "Claude Code", path `C:\Users\User/.claude/skills\aws-amplify\SKILL.md`. |
| [00-real-capture-toolkit-installed-2026-12-08.png](00-real-capture-toolkit-installed-2026-12-08.png) | Claude Code's summary after installing the AWS Agent Toolkit: 28 AWS skills in `~\.claude\skills`, the `aws-mcp` server entry, and a startup hook that runs `aws agent-toolkit update-skill` so the skills stay current. |

![Real capture: aws-amplify in list-installed-skills](00-real-capture-aws-amplify-skill-2026-12-08.png)

![Real capture: AWS Agent Toolkit installed](00-real-capture-toolkit-installed-2026-12-08.png)

## Rendered from command output (01–04)

**How these were made:** images 01–04 are not window screenshots. They were rendered from real command output captured on the build PC (Windows, PowerShell). The full raw output is saved next to each image as a `.txt` file (01–03), so you can read every line instead of trusting the picture. Image 04 is rendered from lines of [BUILD_LOG.md](../../BUILD_LOG.md) itself.

| Image | Raw output | What it shows |
|-|-|-|
| [01-list-installed-skills.png](01-list-installed-skills.png) | [01-list-installed-skills.txt](01-list-installed-skills.txt) | `aws agent-toolkit list-installed-skills`, listing **aws-amplify** for Claude Code at `C:\Users\User\.claude\skills\aws-amplify\SKILL.md`. The image shows the first 3 of the 28 installed skills, with aws-amplify highlighted; the .txt has all 28. |
| [02-skill-file.png](02-skill-file.png) | [02-skill-file.txt](02-skill-file.txt) | `Resolve-Path` of the installed skill file, then its first 25 lines (`name: aws-amplify`, "AWS Amplify Gen 3 and Gen 2"). |
| [03-agent-skills.png](03-agent-skills.png) | [03-agent-skills.txt](03-agent-skills.txt) | `claude -p "What AWS skills do you have available?"` in the project folder: Claude Code lists **aws-amplify** and names it as the main skill for this Next.js project. |
| [04-build-log.png](04-build-log.png) | [BUILD_LOG.md](../../BUILD_LOG.md), lines 30–124 | Selected lines from the Phase 1 setup and deploy sections: the `aws amplifygen3` commands the skill drove (`local init`, `local migration create`, `deploy`, `deploy -e production`, `app edit --git`, `backend info`, `backend user delete`, `backend resume`) and the skill reference files that guided them. |

![aws agent-toolkit list-installed-skills](01-list-installed-skills.png)

![The installed aws-amplify SKILL.md](02-skill-file.png)

![Claude Code listing its AWS skills](03-agent-skills.png)

![BUILD_LOG.md: commands guided by the skill](04-build-log.png)
