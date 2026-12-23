# AGENT_HANDOFF

Handoff between coding agents on Collex (T3 Code, Claude Code, Codex, Antigravity, Gemini CLI, Cursor). Read this right after `AGENTS.md` and before `npx bd ready`. Whoever ends a session updates it; the owner's rule is that it stays current.

This file holds what the tracking systems do not: the verified state of the checkout, active owner rules and decisions, architecture invariants, and what the next agent needs to know immediately. Work items themselves live in Beads (`npx bd ready`) and in each OpenSpec change's `tasks.md`; this file only references them by ID (no markdown task lists outside `openspec/changes/*/tasks.md`).

---

## Release work on 23 December 2026

**Level gap, Build 153 (Collex-l1l1, change `level-gap-difficulty`)** — built, tested and approved by the owner; archived.

- Rule: from 3 levels above the character, enemies take 40, 20, 10 and 5 % of its damage, hit 1.75, 2.5, 3.5 and 5 times as hard, and pay 40, 20, 10 and 5 % of their XP. Hits that only the gap makes heavy warn for 30 steps. Values: `LEVEL_GAP` in `src/sim/tuning/progression.ts`; logic: `src/sim/systems/levelGap.ts`. Bosses and floor guards count 3 levels lower, because they stand 3 above their Zone. Ailment ticks on the player and hazards are not scaled.
- The XP share exists because Optic Marksman rose from level 20 to 23 inside Astrolabe Abyss and cleared it on seeds 7, 11 and 23. Now it stays at 20 and dies.
- Playthroughs: 15 of 15 templates do not finish a Zone 5 levels ahead, 21 of 21 finish the Zone of their level.
- Watch elites: they stand 1 to 2 above their Zone, so a character 1 or 2 levels behind already meets the gap there.

**Consolidation, 23 December, evening (session claude-lead)** — 26 finished changes are archived with the owner's approval of that day (`GAME.md`, decisions log). `first-playable-alpha` was archived without copying its rules into the main specs, because newer specs cover them. Split-off work: Collex-q5vp.16, 2dt.4.1, 6jn.6.2, iaxi.10, iaxi.11, 164.4.3, urj3.11 and nv8. Unique leftovers of the old worktrees are in `~/.cache/collex/keep-2026-12-23`.

**In flight (helpers of claude-lead, shared checkout):** build-sim (`src/sim` combat, hazards, items), build-effects (`view/fx`, enemy bodies, audio cues, ailment events), build-outposts (economy, flow, outposts, stations, crew), build-hud (`src/game/hud` without stations). Only the lead commits.

**Next by priority (P2):** Collex-8os0 (combat Zones partly pure black, check under WebGPU), Collex-vgu4 (functions that specs demand but the game never calls), Collex-cdp0.6 (hub-collapse tests, needs cdp0.1), Collex-umqq.4 and .5 (fonts, DESIGN.md, archive), Collex-go3c.1 and .2. Beads in progress belong to other sessions.

**Template playthroughs (Collex-y82n)** — `npm run test:playthrough` plays the 21 Debug templates through the Zone of their level: 21 of 21 clear at the first attempt (seed 7). Run it after changing gear, skills, enemies, layout or damage. `CALM_OPENING` keeps enforcers and elites 80 m away from the entrance of Corroded Noir; the owner judges it in Debug → REVIEW `calm-opening`.

**Debug quick start (Collex-ws16.1, f4bd0edf)** — DEBUG on the title permanently replaces slot 1 and starts an unequipped Vanguard at Outpost I. Tab → Sandbox offers 21 presets and 22 campaign destinations. Review links open temporary characters. See the [controls](docs/engineering/media/debug-quick-start.png). Clean export typecheck and 38 unit tests passed, plus 66 focused Chromium checks and a live occupied-slot run. The wider unit failures passed on rerun.

Work on `main`. The owner accepts 50–55 FPS for now and has postponed further frame-rate tuning.
Report crashes and device losses separately. There is no formal release and nothing is deferred (owner, 23 December): break open Beads down and work through them.
Check live assignments with `npx bd list --status in_progress --limit 0` before using the older session notes below.
Run Playwright E2E at most once per hour across the shared checkout.

Debug is available by default outside test mode. Add a deterministic REVIEW jump for each ready open playtest and remove it when decided. Keep review characters isolated from saves and settings. See the [review guide](docs/engineering/owner-review.md).

### Test state

- On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
- Give E2E its own free port and export `COLLEX_E2E_PORT` for the build as well as the tests, because it also selects
  the build folder. Without it the server answers 404.
- Browser tests that depend on timing can fail while the machine is loaded. Rerun such a file alone before changing code.

### New since midday

- Debug → REVIEW → Dialogue room starts beside Pell in Corroded Noir. All 29 people share the room. Change the sector and story state before a talk. See [dialogue testing](docs/story/chapters.md#testing-conversations). Early story text and gating follow DESIGN.md through Sector II. Collex-j9ym.

- Debug → REVIEW → `burst` puts 30 stand-ins around an invulnerable hero. Sweep with the halberd to judge the timing and readability of single world-space damage labels (Collex-6qcg). Combat benchmarks allow 17.5 ms p95 frame intervals. CPU and 33 ms hitch limits stay unchanged.

- Overlay texts (zone names, objectives, prompts, barks, loading screen) appear word by word with the quiet `ui_word`
  tone. The code is `src/game/hud/wordReveal.ts`. Reduced motion shows the text at once, and test mode has reduced
  motion on. The owner judges pace and tone through Debug → REVIEW → `overlay-words` (Collex-1sis, Collex-b19b.5).
- The radar and map mark the last hostiles of a floor through the fog (`src/game/hud/minimap/enemyPings.ts`). The HUD
  text had promised this before it was drawn.
- Every effect in the Debug menu's VFX tab now plays (`src/game/game/vfxPreview.ts`). Four listed effects that never
  existed were removed.

- Item texts hold no film wording in any Sector (owner decision of 23 December: `DESIGN.md` applies). Cue cores are now
  Austerity, Afterimage and Blackout, with unchanged ids, and `src/sim/items/renamedItems.ts` updates the names of saved
  items. The scan of story and dialogue texts remains open in Collex-vvw8.6.

### Next steps

1. Collex-q5vp.16 still needs a player-accessible view of all three Outpost-04 boss plaques. The signed and unsigned gate captures are in the Sector 1 verification record.
2. Old specs and Beads were cleared on 23 December: `sector-clearance-boss-summoning` and `debug-menu-vfx-catalog-and-triggers`
   are archived. Withdrawn as replaced by newer work: `class-arc-technician`, `class-corrosive-scavenger`,
   `class-optic-marksman`, `class-vanguard-breacher`, `rare-enemy-affix-system`, `arpg-campaign-and-build-depth` and
   `avatar-pose-view`. Their last text is in Git at `2da1e1e3`. Also withdrawn, with a note in the archive:
   `sector1-level-progression` and `gorgeous-character-sheet-and-inventory`. Every open task has a bead. Beads that were
   closed on code later removed in `f4c390ab` are open again (Collex-sada, Collex-43wa, Collex-8gab.9).
3. `ship-own-fonts` (Collex-umqq) is built: all fonts are declared in `src/game/hud/fonts.css` and served with the game.
   Open: compare title and HUD before and after, then archive.

### Waiting for the owner

- Look, sound and balance checks are listed in the [review guide](docs/engineering/owner-review.md). The colour grade
  per tileset is on in its REVIEW jumps and off in regular play.

### Campaign and balance evidence

Three campaigns at `4441a529` (seeds 7, 11 and 23) finished with one death and three navigation
timeouts. The wider [nine-run sample](docs/engineering/campaign-survival.md) at `b550374d` had seven finishes. Collex-6suc
tracks enemy pursuit. The seed 7 rifle rerun cleared both Synaptic Cortex visits after Collex-3b5m. See the [equipment trials](docs/engineering/equipment-scaling.md)
before changing combat values. The owner allows skilled unarmed victories and has reserved balance approval.
The [illustrated decision list](docs/engineering/owner-review.md) records 23 responses.
The owner kept the dark reference at `a3b8f76e`. It passes the revised 35–55 guard. Recheck
with `node scripts/exposure.ts docs/engineering/media/decisions/reference-hero.png`.
Sector IV and V floor hazards remain opt-in for review.
The movement course checklist was reopened after confirming that the lane is absent from the live game.

## 1. Sender, Receiver, Trigger

| | |
|---|---|
| **Sender** | Claude Code lead session in T3 Code |
| **Receiver** | Any agent that opens the Collex workspace next |
| **Written** | 23 December 2026, 13:50 CET |
| **Code state** | `1c65305c` on `main`, followed by the commit of this file |
| **Active work** | `npx bd list --status in_progress --limit 0` (23 beads, many of them waiting for the owner or for hardware measurements) |

---

## 2. Active Owner Rules (Inherit All of These)

`AGENTS.md` is binding (including **Intelligence-level routing L1–L4** added in `fc6c7ae`). On top of `AGENTS.md`, these owner-locked rules are persisted in `npx bd memories`:

- **Work directly on `main`:** No feature branches, no PRs. Commit early and often with descriptive commit messages. **The lead session pushes verified commits regularly** (owner, 21 Dec 2026: "Commit and push every now and then"; `AGENTS.md` rule 12).
- **Problems: brainstorm first, plan second (`owner-brainstorm-then-plan-on-problems`, 22 Dec 2026):** list at least two causes or options with trade-offs, choose one, write the plan in the bead note or `design.md`, then change code.
- **Modularize a lot (`owner-modularize-a-lot`, 22 Dec 2026):** new code goes into its own small module with a narrow interface; shared files (`game.ts`, `step.ts`, `flow*.ts`, `hud.css`, `hudSync.ts`, `create.ts`, `save.ts`) only get the wiring line. The [architecture spec](openspec/specs/architecture-modularity-and-lifecycle/spec.md) defines lifecycle and adapter rules. The [archived verification](openspec/changes/archive/2026-12-23-long-term-architecture-modularity-and-dereferencing/verification.md) records the split and replay coverage.
- **No general review prompts (`owner-no-general-review-prompts`):** Do not ask the owner for routine code/work review. Execute, verify with automated tests/checks, commit cleanly on `main`, and report concise factual status. (Visual look/feel sign-offs remain the owner's call per `AGENTS.md` rule 13.)
- **Proactive decomposition (`owner-always-decompose-open-work-regularly`):** Always decompose new OpenSpec changes into Beads (`node scripts/spec-beads-bridge.ts import <change> --apply`) and break down open epics into parallel-ready child tasks without waiting to be asked.
- **Campaign mode only — hard Level 30 cap (`owner-campaign-lv30-cap-and-post-story-freeroam`):**
  - 5 **Sectors** (globally renamed from "installments"; never "Acts") × 3 **Zones** (never "missions") + Finale (`wet_room_finale`). **Zone 0** (`prologue_corridor`) belongs to Sector 1.
  - **NO endless mode** (never add dead Endless menus).
  - Unit Level **30** is the hard campaign cap; reaching Lv 30 stops leveling completely. Clearing the 15 campaign Zones once brings K-04 to ~Lv 27; ~5–6 dynamically scaled runs reach Lv 30 for `wet_room_finale`. Any ending of the finale, defeating the Pale Sovereign or refusing to fight, keeps the save and unlocks **post-story freeroam** across all 5 Sectors at Lv 30, where NPCs play their post-story conversations and then switch to purely functional mode once exhausted.
- **Terminology & Fiction (`docs/engineering/arpg-terminology-map.md`, `owner-rule-science-fiction-only-and-never-name`):**
  - Never call them "classes" — use **Chassis Profiles** (`Vanguard Breacher`, `Arc Technician`, `Optic Marksman`; zero profile-specific items; free respec at Dr. Maren Solis ≤ Lv 10).
  - Hard sci-fi only. Never name or reference external games/franchises in player-facing copy, code, specs, or public docs.
- **Strict Server/Client & Content Isolation (`owner-keep-server-client-boundary-clean`, `owner-content-isolation-plugin-registry`):**
  - Keep `src/sim/` 100% pure, headless, deterministic (`1/60 s`, no `three`, no DOM, no `Math.random()`, no `Date.now()`).
  - Keep core `src/sim/` and core `src/game/` strictly isolated from Sector/Hub/Zone modules via `src/sim/content/` (`SectorModule`, `HubModule`, `ZoneModule`). Enforced by `.dependency-cruiser.cjs` (`core-sim-no-direct-sector-hub-zone-imports`, `core-game-no-direct-sector-imports`).
- **Audio & Licences:**
  - Agents may synthesize/add SFX, ambience, foley, and procedural enemy/boss/drop sounds, but **no agent-generated or sourced music** — the owner supplies one loop per slot, 42 slots, listed in `CUSTOM_MUSIC.md` (22 Dec 2026, `owner-music-loops`) (`owner-rule-no-music-from-agents-generated-or`).
  - Licence resolved (`licence-agpl3-gsap-exception-labyrinthos-removed`): **AGPL-3.0-only**, `gsap` is the owner's named exception in `AGENTS.md` rule 6, `Sutra` stays, `Labyrinthos` is removed (`rot-js` only).
- **Pre-beta refactoring (`owner-pre-beta-rename-with-refactor-subagent`):** Rename entities/variables freely pre-beta, but always run a verification/refactor pass afterward. Save format is adaptive pre-beta.

---

## 3. Where Everything Lives (21 December snapshot)

| Area | Location / Command | State on 21 Dec 2026 |
|---|---|---|
| **Work queue & memory** | `npx bd ready`, `npx bd list --status=open`, `npx bd memories` | **0 open `[bug]` beads** (closed 4 verified stale `in_progress` toolchain beads: `Collex-2tv`, `Collex-cp2f`, `Collex-r660`, `Collex-6qns`). 57 curated memories. |
| **Specifications** | `openspec/specs/` (37 capabilities), `openspec/changes/` (112 active, 42 archived) | `openspec validate --all`: **149/149 PASS**. `spec-trace-check.ts --all --baseline`: **PASS** (`newRegressions: []`). 4 completed audit changes archived 21 Dec. |
| **Exported Antigravity Docs** | `docs/session-artifacts/` (see `README.md` inside) | 8 planning/strategy/walkthrough docs exported into the repo with explicit **`ACTIVE` / `IMPLEMENTED` / `SUPERSEDED`** banners on line 1 of every file. |
| **Engineering & Design Docs** | `GAME.md`, `ARCHITECTURE.md`, `DESIGN.md`, `MOOD.md`, `docs/engineering/` | Includes `arpg-terminology-map.md`, `arpg-inspiration-idea-bank.md` (8-game idea bank, brainstorm-only), `campaign-zone-level-table.md`. |
| **Architecture Guardrails** | `npm run architecture:check` (`.dependency-cruiser.cjs`) | **0 errors, 0 warnings** across `492` modules / `2,213` dependencies. `flow.ts` split (`3,281 → 101 L` facade + `flowState/Zone/Boss/Hub.ts`). |
| **Lint & Build** | `npm run lint`, `npm run typecheck`, `npm run build` | `biome check src/`: **442 files, 0 issues**. `tsc --noEmit` & `vite build` clean (`~3.75 s`), vendor chunks split. |
| **5-Graph Semantic Change Model (P0–P5)** | `engineering/semantics/`, `engineering/policies/`, `scripts/{semantic-deps,semantic-registry,impact-plan,evidence-collect,evidence-reconcile,prediction-observatory,observe-ci}.ts` | Live: Friction pilot graph, symbol-level `npm run impact -- --symbol ... --explain`, 7-state evidence ledger, OPA Rego v1 (**47/47 OPA tests PASS**), all OPA CLI calls guarded by `OPA_EVAL_TIMEOUT_MS = 15_000`. |
| **3D Actors & Assets** | `public/assets/`, `scripts/rig-actors.mjs` | **38/38** actor GLBs rigged, skinned & animated (6 clips each, `gltf-transform validate` 0 errors, `20/20` Chromium `actors.browser.test.ts`). **0 SHA-256 binary duplicates** (`-2.41 MB` saved). |
| **Shell PATH Note (macOS)** | `export PATH="/opt/homebrew/bin:$HOME/.local/bin:$PATH"` | Prefix shell commands with this when running `node`/`npm`/`bd`/`opa` in non-login subshells. |

---

## 4. What Is Shipped & Verified (Major Milestones)

1. **Zone 0 (Prologue Corridor), Hub 1 (Outpost-04) & Sector 1 — Complete & Polished:**
   - Linear Level 1 corridor (`prologue_corridor`, 3 enemies, well-spaced tutorial prompts, hard-coded white Common loot drop, pickup, exit to Hub 1); Title Menu New Game starts in Zone 0 (`88679fc`).
   - Zone 0 checks the tutorial vest by item on pickup and equip. The prologue tests and both tutorial UI cases passed. Review both bends, the vest and the exit in [the prologue record](openspec/changes/archive/2026-12-23-prologue-onboarding-zone/verification.md).
   - Outpost-04 standardized on Pell Hargreave / Dr. Maren Solis / Vesper Kroll + Stash/Bounty/Telemetry panels + Calibration Bench.
   - Sequential 3-Zone unlock (`corroded_noir` → `subdeck_media` → `cyanotype_vault`), fixed 3/4/5 floors, checkpoints, death reset, 3-phase `ochre_sovereign` boss, `zoneTension.ts`, 12-affix progression, destructible furniture (`furniture_break_*` + debris + Scrip), escalating drop glow (`DROP_TIER_VISUALS[1..6]`) & D-minor/D5 harmonic drop/enemy/boss audio (`7cc1b57`, `d444477`).
   - All 6 Sector 0/1 Playwright E2E suites green (`19/19 PASS`, `88679fc`).
2. **Sector 2 (*Foundry & Ferrofluid*) — 100% Complete & Verified (`faea30d`):**
   - Outpost II (`hub_foundry`), 3 Foundry Zones (Lv 8–12), `act2FoundryHazards.ts`, Foundry enemy roster + `cobalt_leviathan` (Lv 15), Sector 2 audio, Outpost II services, Sector II Ink narrative, `6/6` `tests/e2e/sector2-foundry.spec.ts`. Closed `Collex-7vtc`, `Collex-nyuc`, `Collex-7ek8.{1,3,4}`, `Collex-swlg.1`.
3. **Skinnable & Expandable In-Game UI Overhaul (`ac82707`–`0bacaa4`):**
   - `skinTokens.css` + `skinRegistry.ts` (`industrial-noir`, `high-contrast-telemetry`), `slotRegistry.ts`, 4-tab live Options menu (`collex.uiOptions.v1`).
   - Corner Minimap + `[M]` dual-mode Large Map + clickable custom Waypoint Pins (`3.5 m` auto-clear, rim chevron, `registerMapMarkerProvider`).
   - Unified 3-column Character/Paperdoll Gear/Inline Augmentation Socket Drawer/Bag Inventory Sheet (`[C]`/`[I]`) + `sheetRegistry.ts`.
   - `[K]` Skill Loadout Configurator (`skillLoadoutPanel.ts`, `skillProviderRegistry.ts`, persisted in save).
   - `tests/e2e/ui-menus-and-hud.spec.ts` (`5/5 PASS`).
4. **Autonomous Playthrough Bot (`1989798`, `88679fc`):**
   - Pure deterministic `src/sim/ai/autoplayBot.ts` + lazy-loaded `src/game/debug/autoplayBridge.ts` (Debug Window `AUTO-PLAY` toggle, Zone 0, Sector 1, and hazard-aware Sector 2).
5. **Audit & Cleanup Wave (`0d0b440`, `6374db6` — all 4 epics closed):**
   - `Collex-bprl` (OPA 15s timeouts, shared GPU weapon/NPC cache disposal, full-HP retention equip fix), `Collex-bmxk` (7 dead files removed, 0 asset duplicates, `sector3Roster.ts` wired into `sector3Adapter.ts`), `Collex-t55t` (4 new core unit test suites + 6 OpenSpecs archived + trace baseline refreshed), `Collex-2jpx` (`flow.ts` split into 4 acyclic submodules + `sim/items` & `sim/level` barrel bypasses eliminated).

---

### In flight: sessions and file areas

One session works on the project, directly on `main`. No files are reserved. Read the live
claims with `npx bd list --status in_progress --limit 0`. The assignments and test queues of
22 December are in the git history of this file.

Still valid from that day:

- Heavy test runs share `flock .git/collex-verify.lock`. Jobs that measure time need a quiet machine.
- `/tmp` is a 16 GB memory disk. Put exports, builds and pictures in `~/.cache/collex/<name>/`.
- New files in `src/` have at most 500 lines, and larger stored files may not grow (`npm run size:check`).
- `node scripts/spec-beads-bridge.ts reconcile <change>` writes `tasks.md` unless `--dry-run` is given, and unticks tasks whose beads are open.

---

## 5. High-Priority Open Directions (Check `npx bd ready`)

- All five Sectors and the finale are reachable. Track campaign retries and boss pacing in `Collex-zm63` and `Collex-vofx`. The [zone table](docs/engineering/campaign-zone-level-table.md) gives the expected levels.
- **Mechanics Game Wiki (`Collex-kmbd`)** — The player guide lives in `docs/wiki/index.md`. Run `npm run wiki:check` to validate it. The in-game viewer remains a future idea.
- **Owner Visual Sign-Offs (`Collex-34x`):** Only the owner approves look/feel changes; never close sign-off beads autonomously.

---

## 6. Operational Gotchas for Next Agent

1. **Port `4173` vs `5173` vs `4174`:** `4173` is reserved for `vite preview` (`strictPort`) used by `npm run e2e` — never leave a persistent server on `4173`. `5173` is `npm run dev`; `4174` is `collex-stable`.
2. **Do NOT run `npm run plan -- sync` blindly on hand-ticked OpenSpec changes** (`Collex-n862` — it can untick hand-checked tasks). Prefer `node scripts/spec-beads-bridge.ts` and `npm run evidence:reconcile -- --dry-run`.
3. **WebGPU + WebGL 2 parity:** Automated tests and headless screenshots run with `?forceWebGL=1` (`AGENTS.md` rule 2). Never import `WebGLRenderer`, `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, `EffectComposer`, or raw GLSL.
4. **Keep this file honest:** Update Sections 1, 3, 4, and 5 whenever a major milestone lands or an owner decision changes. If this file and Beads ever disagree, Beads is right — fix this file in the same commit.
