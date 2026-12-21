# Exported Session Artifacts (Antigravity → Repo)

> **FOR FUTURE AGENTS:** This folder holds planning, strategy, and walkthrough documents exported from Antigravity's external artifact directory (`~/.gemini/antigravity/brain/e6abfe87-1db0-44c0-9485-a1240b3d42a4/`) so they stay inside the repository across tools (e.g. T3 Code, Claude Code, Codex, Antigravity).
>
> **Source-of-truth rule:** `openspec/` (specs & active changes) and Beads (`npx bd ready` / `npx bd list`) remain the **only** authoritative trackers of open work. **Do NOT treat `IMPLEMENTED`, `SUPERSEDED`, or `HISTORICAL` files below as open tasks.**

## Artifact Inventory & Current State (as of 2026-12-21, HEAD `6374db6`)

| File | State | Beads / Commits | Guidance for Future Agents |
|---|---|---|---|
| [game_wiki_strategy.md](game_wiki_strategy.md) | **ACTIVE / UNIMPLEMENTED** | `Collex-kmbd` | Unbuilt strategy for the mechanics-only Game Wiki. Check `npx bd show Collex-kmbd` and create/sync OpenSpec before implementing. |
| [autoplay_bot_architecture_plan.md](autoplay_bot_architecture_plan.md) | **IMPLEMENTED / ARCHIVED** | `Collex-sph1`, `Collex-r6t6` (closed) | Shipped in `src/sim/ai/autoplayBot.ts` + lazy `autoplayBridge.ts` (Zone 0, Sector 1, Sector 2). Reference only. |
| [sector1_polish_and_module_isolation_plan.md](sector1_polish_and_module_isolation_plan.md) | **IMPLEMENTED / ARCHIVED** | `Collex-3xc9`, `Collex-7wiw`, `Collex-u6v` (closed) | Shipped in `src/sim/content/` with strict `depcruise` isolation rules. Reference only. |
| [walkthrough.md](walkthrough.md) | **HISTORICAL / COMPLETED** | `2c2df24` → `88679fc` | Snapshot walkthrough of the isolation/polish wave; all follow-ups listed inside were subsequently implemented and closed. |
| [sector1_polish_plan.md](sector1_polish_plan.md) | **IMPLEMENTED / SUPERSEDED** | Superseded by plan above | Early Sector 1 polish wave roadmap. All work completed; do not re-execute. |
| [outpost04_first_hub_plan.md](outpost04_first_hub_plan.md) | **IMPLEMENTED / ARCHIVED** | Closed | Outpost-04 first hub design & implementation plan. Shipped and verified. |
| [learning_proposal.md](learning_proposal.md) | **IMPLEMENTED / ARCHIVED** | Applied | Skill updates already merged into `.agents/skills/multi-agent/SKILL.md` and `.agents/skills/beads-parallel/SKILL.md`. |
| [teamwork_prompt_573907ee-31b7-44dd-9467-07da1ca0ec97.md](teamwork_prompt_573907ee-31b7-44dd-9467-07da1ca0ec97.md) | **COMPLETED RUN PROMPT** | `faea30d` (`Collex-7vtc`, `Collex-nyuc`, `Collex-7ek8.{1,3,4}`, `Collex-swlg.1` closed) | Prompt for the completed Sector 2 Foundry & Ferrofluid Teamwork run. Historical record only. |

### Already Canonical Elsewhere in the Repo
- **ARPG Terminology Map:** Already maintained canonically at [../engineering/arpg-terminology-map.md](../engineering/arpg-terminology-map.md) (not duplicated here to avoid drift).
- **UI & Live Review Screenshots (`.png`):** Not committed to Git to keep repository size lean; originals remain locally in `~/.gemini/antigravity/brain/e6abfe87-1db0-44c0-9485-a1240b3d42a4/`.
