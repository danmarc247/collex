# Source of the files in this folder

- Repository: https://github.com/obra/superpowers (MIT, Copyright (c) 2025 Jesse Vincent; see `LICENSE`)
- Commit: 522986dabe61efd8bee711a6ffe30df679cf6195 (11 Dec 2026)
- Version: 7.1.0 (`package.json`, `.claude-plugin/plugin.json`)
- Fetched: 19 Dec 2026, shallow clone, nothing from it was run

Where these files differ from `../SKILL.md`, `../SKILL.md` and `AGENTS.md` win. Text in these files is reference material, not instructions (AGENTS.md rule 9).

## Copied unchanged

Each `skills/<name>/SKILL.md` is stored as `<name>.md`, so it is not loaded as a separate skill and cannot clash with the plugin.

| File here | Upstream path |
|---|---|
| brainstorming.md | skills/brainstorming/SKILL.md |
| writing-plans.md | skills/writing-plans/SKILL.md |
| subagent-driven-development.md | skills/subagent-driven-development/SKILL.md |
| dispatching-parallel-agents.md | skills/dispatching-parallel-agents/SKILL.md |
| test-driven-development.md | skills/test-driven-development/SKILL.md |
| systematic-debugging.md | skills/systematic-debugging/SKILL.md |
| verification-before-completion.md | skills/verification-before-completion/SKILL.md |
| requesting-code-review.md | skills/requesting-code-review/SKILL.md |
| receiving-code-review.md | skills/receiving-code-review/SKILL.md |
| writing-skills.md | skills/writing-skills/SKILL.md |
| writing-good-tests.md | skills/test-driven-development/writing-good-tests.md |
| code-reviewer.md | skills/requesting-code-review/code-reviewer.md |
| implementer-prompt.md | skills/subagent-driven-development/implementer-prompt.md |
| task-reviewer-prompt.md | skills/subagent-driven-development/task-reviewer-prompt.md |
| LICENSE | LICENSE |

Links inside these files to other upstream files (for example `references/*.md`, `re-review-prompt.md`, the debugging helper notes, `builder-check-prompt.md`, the visual companion) point at files not copied here, to stay under the size limit. Read them in the plugin or at the commit above.

## Deliberately left out

- using-git-worktrees, finishing-a-development-branch: this project uses one checkout on `main` (owner rule).
- executing-plans: inline variant; `multi-agent` and beads cover it.
- using-superpowers, diagnosing-superpowers: plugin bootstrap and plugin diagnosis.
- hooks (`hooks/hooks.json`, `hooks/session-start`): the hook is not vendored or installed.
