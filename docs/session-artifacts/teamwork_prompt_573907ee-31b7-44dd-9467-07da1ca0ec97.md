> **Artifact State:** `COMPLETED RUN PROMPT` (as of 2026-12-21, commit `faea30d`). Sector 2 Foundry & Ferrofluid Teamwork run finished and closed (`Collex-7vtc`, `Collex-nyuc`, `Collex-7ek8.{1,3,4}`, `Collex-swlg.1`). Historical record only.

Complete all remaining open Sector 2 tasks (Foundry & Ferrofluid — Outpost II `hub_foundry`, 3 Zones Lv 8–12, Boss `cobalt_leviathan` Lv 15) in `/Users/daniel/Documents/Collex` (branch `main`, building on HEAD `2c2df24`), bringing the Sector 2 epics and Sector 2 portions of the cross-sector epics to completion.

Working directory: /Users/daniel/Documents/Collex
Integrity mode: development

## Requirements

### R1. Core Sector 2 Zones, Enemies, Boss, and Audio
Complete all remaining open work in `sector2-hub-and-foundry-zones` (`Collex-7vtc` / `openspec/changes/sector2-hub-and-foundry-zones/`), `sector2-enemies-and-bosses` (`Collex-nyuc` / `openspec/changes/sector2-enemies-and-bosses/`), and the Sector 2 Foundry sound work in `sectors2-3-enemy-sound-sets` (`Collex-7ek8`, specifically `Collex-7ek8.1` plus polyphony and tests). Build on the already-shipped Sector 2 modules and assets (`src/sim/level/hubs/hub_foundry.ts`, `src/sim/systems/sector2Progress.ts`, `src/sim/enemies/sector2Roster.ts`, `src/sim/enemies/act2FoundryRoster.ts`, `src/sim/systems/act2FoundryHazards.ts`, `src/game/sectors/sector2.ts`, rigged/animated `public/assets/bosses/boss_02_cobalt_leviathan.glb`, Foundry enemy GLBs, and `tests/e2e/sector2-foundry.spec.ts`).

### R2. Outpost II Services and Sector II Narrative
Complete all Sector II scope in `hub-outposts-2-to-5-services` (`Collex-bicn`, Outpost II services) and `narrative-acts-2-to-5-ink` (`Collex-swlg`, Sector II Ink knots), leaving Sector 3+ / Sector III+ work untouched unless shared infrastructure requires it.

### R3. Repository Rules and Owner Constraints
Follow `AGENTS.md` and owner rules:
- Always prefix shell commands with `export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH"`.
- Never use `"class"` or `"classes"` in game/narrative terminology (use **Chassis Profile**).
- Never touch the 6 untracked `openspec/specs/*` directories.
- Keep `depcruise` at 0 violations and `biome check src/` at 0 errors/warnings.
- Use targeted `git add`, verify, and commit changes on `main`.
- Do not ask the owner for general review prompts; report concise factual status.

## Verification Resources
- Existing repository verification suite (`npm run verify`), `depcruise`, `biome check src/`, and `tests/e2e/sector2-foundry.spec.ts`, plus tests covering the implemented OpenSpec scenarios.

## Acceptance Criteria

### Scope and Task Completion
- [ ] All open Sector 2 tasks in `Collex-7vtc`, `Collex-nyuc`, `Collex-7ek8` (`Collex-7ek8.1` and polyphony/tests), `Collex-bicn` (Outpost II services), and `Collex-swlg` (Sector II Ink knots) are completed and closed in Beads.
- [ ] The 6 untracked `openspec/specs/*` directories remain untouched, and game/narrative terminology uses **Chassis Profile** rather than `"class"` or `"classes"`.

### Verification and Repository Health
- [ ] `npm run verify` passes cleanly (including `typecheck`, `lint`, `test`, `test:browser`, `build`, `e2e`, and `openspec validate --all`), with tests covering the implemented OpenSpec scenarios.
- [ ] `depcruise` reports 0 violations and `biome check src/` reports 0 errors and 0 warnings.
- [ ] Changes are committed on `main` using targeted `git add`, and concise factual status is reported without asking for general review prompts.