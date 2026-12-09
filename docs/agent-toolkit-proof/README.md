# AWS Agent Toolkit proof

HumAInHand was built with Claude Code and the AWS Agent Toolkit **aws-amplify** skill (Amplify Gen 3). These screenshots show the skill installed on the build machine and in use. The step-by-step record of what the skill guided, with every `aws amplifygen3` command, is in [BUILD_LOG.md](../../BUILD_LOG.md).

| Image | What it shows |
|-|-|
| [01-list-installed-skills.png](01-list-installed-skills.png) | `aws agent-toolkit list-installed-skills` on the build PC, listing **aws-amplify** for Claude Code at `~/.claude/skills/aws-amplify/SKILL.md`. |
| [02-skill-file.png](02-skill-file.png) | The installed skill file itself (`aws-amplify/SKILL.md`, "AWS Amplify Gen 3 and Gen 2"), opened from that path. |
| [03-agent-skills.png](03-agent-skills.png) | Claude Code answering "What AWS skills do you have available?" with **aws-amplify** in the list. |
| [04-build-log.png](04-build-log.png) | A BUILD_LOG.md section with the `aws amplifygen3` commands the skill drove (deploy, migrations, branch tracking) and the skill reference files that guided them. |

![aws agent-toolkit list-installed-skills](01-list-installed-skills.png)

![The installed aws-amplify SKILL.md](02-skill-file.png)

![Claude Code listing its AWS skills](03-agent-skills.png)

![BUILD_LOG.md: commands guided by the skill](04-build-log.png)
