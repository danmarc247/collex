# AGENT_HANDOFF

Handoff between coding agents on Collex (T3 Code, Claude Code, Codex, Antigravity, Gemini CLI, Cursor). Read this right after `AGENTS.md` and before `npx bd ready`. Whoever ends a session updates it; the owner's rule is that it stays current.

This file holds what the tracking systems do not: the verified state of the checkout, active owner rules and decisions, architecture invariants, and what the next agent needs to know immediately. Work items themselves live in Beads (`npx bd ready`) and in each OpenSpec change's `tasks.md`; this file only references them by ID (no markdown task lists outside `openspec/changes/*/tasks.md`).

---

## Release work on 23 December 2026

Work on `main`. The owner accepts 50–55 FPS for now and has postponed further frame-rate tuning.
Report crashes and device losses separately. Leave deferred Beads until after release.
Check live assignments with `npx bd list --status in_progress --limit 0` before using the older session notes below.
Run Playwright E2E at most once per hour across the shared checkout.

Debug is available by default outside test mode. Add a deterministic REVIEW jump for each ready open playtest and remove it when decided. Keep review characters isolated from saves and settings. See the [review guide](docs/engineering/owner-review.md).

The 10:55 CET Playwright run on 23 December passed all 105 checks at
`206f6350` in 21.7 minutes. Its final evidence gate found seven missing REVIEW
records, resolved on main. The screenshot exposed DBG covering the guide.
The correction at `e6045af0` passed Chromium checks and needs the next scheduled
production replay. Atlas travel at `455f43f9` uses real gate commands for all
five Sectors. The cave pass at `4441a529` preserves light and enemy rolls and
clears the loot scatter radius. Use a dedicated free port for E2E.

The [latest nine campaigns](docs/engineering/campaign-survival.md) at `b550374d` had seven
finishes, five navigation timeouts and 18 deaths. Two characters exhausted their retries in
Sodium Lightbox. Both failed again at `9e850eb0` with five deaths each and no timeouts in that Zone. The reachable cooling station fix alone did not resolve this. Collex-6suc
tracks enemy pursuit. The seed 7 rifle rerun cleared both Synaptic Cortex visits after Collex-3b5m. See the [equipment trials](docs/engineering/equipment-scaling.md)
before changing combat values. The owner allows skilled unarmed victories and has reserved balance approval.
The [illustrated decision list](docs/engineering/owner-review.md) records 23 responses.
The owner kept the dark reference at `a3b8f76e`. It passes the revised 35–55 guard. Recheck
with `node scripts/exposure.ts docs/engineering/media/decisions/reference-hero.png`.
Sector IV and V floor hazards remain opt-in for review.
The movement course checklist was reopened after confirming that the lane is absent from the live game.

## 1. Sender, Receiver, Trigger (historical snapshot)

| | |
|---|---|
| **Sender** | T3 Code / Antigravity Lead (unblock & triage pass after multi-day marathon) |
| **Receiver** | Any agent opening the Collex workspace next (T3 Code, Claude Code, Codex, Antigravity, Gemini CLI, Cursor) |
| **Written** | 21 Dec 2026, 20:55 CET |
| **Baseline Commit** | `544a2a2` + unblock/triage commit on `main` (`src/build.ts`: `BUILD = 149`) |
| **Working Tree** | Clean (`git status --short` empty). **0 open `[bug]` beads.** **1 active `in_progress` bead (`Collex-ayxs`, AGENTS.md size budget).** |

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
   - Outpost-04 standardized on Pell Hargreave / Dr. Maren Solis / Vesper Kroll + Stash/Bounty/Telemetry panels + Calibration Bench.
   - Sequential 3-Zone unlock (`corroded_noir` → `subdeck_media` → `cyanotype_vault`), fixed 3/4/5 floors, checkpoints, death reset, 3-phase `ochre_sovereign` boss, `zoneTension.ts`, 12-affix progression, destructible furniture (`furniture_break_*` + debris + Scrip), escalating drop glow (`DROP_TIER_VISUALS[1..6]`) & D-minor/D5 harmonic drop/enemy/boss audio (`7cc1b57`, `d444477`).
   - All 6 Sector 0/1 Playwright E2E suites green (`19/19 PASS`, `88679fc`).
2. **Sector 2 (*Foundry & Ferrofluid*) — 100% Complete & Verified (`faea30d`):**
   - Outpost II (`hub_foundry`), 3 Foundry Zones (Lv 8–12), `act2FoundryHazards.ts`, Foundry enemy roster + `cobalt_leviathan` (Lv 15), Sector 2 audio, Outpost II services, Act II Ink narrative, `6/6` `tests/e2e/sector2-foundry.spec.ts`. Closed `Collex-7vtc`, `Collex-nyuc`, `Collex-7ek8.{1,3,4}`, `Collex-swlg.1`.
3. **Skinnable & Expandable In-Game UI Overhaul (`ac82707`–`0bacaa4`):**
   - `skinTokens.css` + `skinRegistry.ts` (`industrial-noir`, `high-contrast-telemetry`), `slotRegistry.ts`, 4-tab live Options menu (`collex.uiOptions.v1`).
   - Corner Minimap + `[M]` dual-mode Large Map + clickable custom Waypoint Pins (`3.5 m` auto-clear, rim chevron, `registerMapMarkerProvider`).
   - Unified Diablo 4–style 3-column Character/Paperdoll Gear/Inline Augmentation Socket Drawer/Bag Inventory Sheet (`[C]`/`[I]`) + `sheetRegistry.ts`.
   - `[K]` Skill Loadout Configurator (`skillLoadoutPanel.ts`, `skillProviderRegistry.ts`, persisted in save).
   - `tests/e2e/ui-menus-and-hud.spec.ts` (`5/5 PASS`).
4. **Autonomous Playthrough Bot (`1989798`, `88679fc`):**
   - Pure deterministic `src/sim/ai/autoplayBot.ts` + lazy-loaded `src/game/debug/autoplayBridge.ts` (Debug Window `AUTO-PLAY` toggle, Zone 0, Sector 1, and hazard-aware Sector 2).
5. **Audit & Cleanup Wave (`0d0b440`, `6374db6` — all 4 epics closed):**
   - `Collex-bprl` (OPA 15s timeouts, shared GPU weapon/NPC cache disposal, full-HP retention equip fix), `Collex-bmxk` (7 dead files removed, 0 asset duplicates, `sector3Roster.ts` wired into `sector3Adapter.ts`), `Collex-t55t` (4 new core unit test suites + 6 OpenSpecs archived + trace baseline refreshed), `Collex-2jpx` (`flow.ts` split into 4 acyclic submodules + `sim/items` & `sim/level` barrel bypasses eliminated).

---

### In flight: sessions and file areas (historical assignments from 22 December)

**Work order (owner's goal, 21 Dec):** pick by label, lowest first: `wave-1` broken in play now, `wave-2` the campaign can be finished (Sectors IV, V, finale), `wave-3` safety, fairness and saves, `wave-4` additions the owner approved. No label: later. Command: `npx bd ready --label wave-1`.

**The e2e pause is over (22 Dec, 05:15).** Playwright e2e runs in the short lane, only the affected files; the full e2e suite only `takeover-lead`, on the newest `main`. Whoever changes saving, resuming or floor changes runs `sector-transitions.spec.ts` and `sector1-gate.spec.ts` before the push.

**Usage limit:** at 00:28 all sessions stopped at the 5-hour limit, because about 13 ran at once. So: commit after every finished step, start no subagents, and at most 6 to 7 sessions work at the same time. Working (07:27): `modularize`, `transitions`, `skill-input`, `tutorial-spec`, `implement-all`, `arpg-gaps`, `ui-polish`. Next, one by one, when one of them is done: `world-ui` (needs `combat.ts`, `save.ts` and `create.ts` free; its open work is saved in `refs/backup/world-ui-save`), `sector-effects` (after `bossTelegraphs` is split), verification.

**GitHub runs:** a waiting run is replaced by the next push, so pushes that change only documents carry `[skip ci]` in the commit message.

**Load, three lanes since 08:00:**
- **Big lane** `flock .git/collex-verify.lock`: full unit suite, build, full browser suite. At most 8 workers.
- **Short lane** `flock .git/collex-short.lock`: up to three e2e files (Playwright on port 4173) or one single build, one worker, at most about 6 minutes. Only this lane uses port 4173. Stop your preview server when the job ends, a leftover one blocks the next job. A single build may take the big lane instead if that one is empty (`flock -n` tells you). Queue only your newest commit: remove a waiting job when a newer commit replaces it.
- **Picture lane** `flock .git/collex-shots.lock`: component browser tests (`vitest.browser.config.ts`), screenshots and probes with a server on your own port, one worker, at most about 6 minutes.
- **All three lanes** only for jobs that measure time (`crowd-performance`, `bench`, frame times), always in this order: `flock .git/collex-shots.lock flock .git/collex-short.lock flock .git/collex-verify.lock <command>`. Longest queue first: until 09:55 the order was the other way round, and one job held two empty lanes while it waited for the third. Never use the old order, both together can block each other for good.
- **Full e2e suite** (`takeover-lead` only): short lane, in batches of at most three files, one `flock` per batch.
- Outside the lanes only affected unit test files, `nice -n 15`, at most 4 workers. At load 106 tests run into their time limits.
- Queue a job only when its commit is final, and take it out when the commit changes. Use the full path `/home/user/projects/collex/.git/...` in worktrees.

**`/tmp` is a 16 GB memory disk and was full at 08:17 on 22 Dec.** Everything there is lost at a restart and takes memory away from the tests. So: exports, builds, extra worktrees and pictures go to `/home/user/.cache/collex/<your actor name>/` (912 GB free), at most two exports at a time, delete an export when its check is done. Delete only your own folders. If a test, build or commit failed around 08:17 with "No space left on device", repeat it.

**Commit and push regularly (owner, 21 Dec, told to several sessions directly).** Every session commits each finished step by explicit path and may push `main` when all of this holds:
1. Typecheck, lint, `spec:trace` and the affected unit tests pass on a clean export of exactly the commit you push.
2. The latest finished CI run is not red because of your own commit.
3. Nothing on the way needs the owner's look first (landmarks, place sounds, Sector III abilities). Those stay on branches. Approved on 22 Dec: enemy limbs, boss fight times, UI polish, the 15 enemy kits, the Sovereign and renewal wording. sector-assets wires the kits on `impl/enemy-kits` (may edit `src/game/view/actors/**` there); takeover-lead merges.
4. Collect: one push per finished piece of work, not per commit. Never force-push.

**New work starts in your own worktree** (`git worktree add --detach <path> origin/main`, link `node_modules` and `.tools`; without `.tools` the OPA workflow tests fail with `spawnSync opa ENOENT`), not in the shared folder `/home/user/projects/collex`. Land it with `git fetch && git rebase origin/main`, the checks above, then `git push origin HEAD:main`. Commit the edits you still have in the shared folder and push them at once: at 00:16 local and remote `main` had split, because one side was committed and not pushed and the other was pushed from a worktree. The coordinator keeps the shared folder up to date.

takeover-lead merges the branches, runs the full verify on the newest `main` and tells the author of a failure, who fixes it first. Other sessions run no full suites.

**State of `main` (12:15):** `87b10683`, the GitHub run is green in all jobs. New since the morning: the death penalty is saved at the moment of death (Collex-j06q), the travel label at outposts (Collex-fchy), floor bosses know their zone (Collex-54r0), a talk closed early comes back (Collex-67ee), seven murals without a proven origin are gone (Collex-kubw), `game.ts`, `hudSync.ts`, `save.ts` and `flowZone.ts` are split into modules. Merge `main` into older branches before you go on. New work goes on a new branch from `origin/main`.

**Usage limit (22 Dec):** all sessions stood still from about 10:15 to 12:10 because the 5-hour limit was used up. So: at most seven sessions at once, no subagents, commit after every finished step. After a stop queue your test jobs again.

**Servers for the owner** run as user services, so they do not end with a session: `collex-trial-4` (port 4175, version 4, serves a copy in `/home/user/.cache/collex/coordinator/trial/v4/dist`), `collex-dev` (port 5173). Version 5 comes to port 4178. Start new ones with `systemd-run --user --unit=<name> ...`.

**Branches are merged (23 Dec 2026):** the owner accepted all open changes ("Merge all necessary branches, I accept all changes"), so trial versions 3 to 6 are on `main`: late Sector behaviours and fairness, the enemy kits and effects of Sectors III to V, signature relics, tension sounds, calmer flicker and lamp glow, crisp shadows, save choices, cost of a death, rarity unlock message, finale polish and the services of Outposts II to V. Where a branch and `main` had two versions of the same thing, the newer one of `main` stayed (melting refusal, finale rewards, resuming from the title). Merged branches are deleted. Start new work from `origin/main`. Two branches stay, because their worktrees hold unsaved work: `impl/sector-effects-kits` (hit flash, single-pass drawing) and `measure/campaign-v5` (shield measurement). All 104 Playwright tests passed on the merged state at `bf904bfb` on 23 December. See the [gameplay regression checks](docs/engineering/quality-gates.md#live-gameplay-regressions) for the five reported gameplay bugs.
- Checked, nothing to do: a character is level 27 after all 15 zones (27.17 to 27.19 on 12 seeds); all six bosses stand on the floor.

**File sizes (on `main` since c4dfddc):** `architecture:check`, also on GitHub, allows new files in `src/` at most 500 lines, and larger stored files may not grow. Put new code into its own module. Only when you merge a branch that started before c4dfddc: merge `main`, run `npm run size:check -- --rebaseline`, commit `engineering/file-size-limits.json`.

**Splitting shared files:** always files nobody has open, done by `modularize` alone. Done: the six rosters, `outpostServices`, `skillCatalog`, `craftingParadox`, `characterMath`, `bossTelegraphs`, the free HUD panels (old file exports everything, code in the folder of the same name). Next: free simulation files, then drawing and sound. Waiting: `combat.ts`, `enemies.ts`, `tuning.ts`, both `bossChoreography.ts` after the owner's decision on `impl/combat-fairness`; `sounds.ts`, `hud.css`, `hud/index.ts` after `impl/low-health`; `game.ts` and `hudSync.ts` now, then `save.ts` and `flowZone.ts` (no open branch changes them; ask `modularize` before you do); `step.ts` stays as it is; `flowState.ts` after `impl/campaign-end`.

Remove a row when its work is committed. Beads holds the status; this table only says who may write where.

| Session (`BEADS_ACTOR`) | Beads | Writes |
|---|---|---|
| Project state takeover (`takeover-lead`), merges branches and runs the full verify | integration batches, the frame time check of `Collex-gbjj` on a quiet machine, `Collex-dr1y`, `g8eb`, `ll9n`, `trhz`, `82j3`, `52z7` | `src/engine/look.ts`, `src/game/view/**`, `src/game/game.ts`, `src/game/sectors/**`, `src/sim/**` (all except files in the tutorial and implement-all rows), `sector3-*` and `performance-and-d3-best-practices` changes, `package.json`, `.github/**` |
| Seven takeover subagents, each in its own worktree; only the takeover lead integrates | none named yet | New tests in `tests/unit/{sim,level,engine,game,story}`; speed of existing `tests/unit` (not `hud`); `src/game/hudSync.ts`, `src/game/view/{fx,level}`, `src/engine/**`; `vite.config.ts`, `index.html`, `src/game/{boot,registry}.ts`, loaders; unused files from `public/assets/` to `assets-src/unused/`. Files named in other rows are excluded |
| World-space UI (`world-ui`), open bugs nobody else owns | `Collex-1s5i` save recovery and resume, then `Collex-dnpj` death recap; `v3ni/calmer-flicker` waits for the owner's look | `src/game/storage.ts` and new modules next to it, title screen messages, wiring lines in `boot.ts`, `save.ts`, `game.ts`; `src/game/flashLimiter.ts`; `screenMotion*`; no file on the UI polish branch |
| UI polish (`ui-polish`), worktree branch `t3/polish-game-ui` | `Collex-p29h`, `xkx1` in batch-2; then `g4g8`, `d25s`, `r6hf`, `ja8z`, `rtwp`, `9j8h` | `src/game/hud/**` (except files named in other rows), `ui-hud-polish-pass` change; reaches `main` only after owner sign-off |
| Sector 2-5 assets (`sector-assets`) | epics `ta5j`, `cdp0`, `ljme`, `pqlt`, `swlg` | `story/**`, `src/game/story/**`, `public/assets/**`, `assets-src/**`, new `scripts/forge-*`, zone, boss and ambience files in `src/engine/audio/**`, `sector4-*`, `sector5-*`, `sectors4-5-*`, `sector-places-identity`, `narrative-acts-2-to-5-ink` changes |
| Tutorial pacing and item drops (`tutorial-spec`) | `Collex-s5st` deferred loading (owner), rarity by character level (`Collex-sejq.1`, `.2`, `.14`, `.5`, then `.13`, `.3`, `.4`), `Collex-3met`, `3ntw`, `1mp0` | `src/game/hud/menus.ts`; new `src/sim/systems/campaignXp.ts`; zone levels in `src/sim/content/adapters/sector5Adapter.ts`; XP rounding only in `src/game/hud/inventory.ts`, `src/game/hudSync.ts`, `src/game/worldUi/readModel.ts`; `src/sim/systems/act2FoundryHazards.ts`; `src/sim/level/prologueCorridor.ts`; `src/sim/systems/{prologueOnboarding,flowState,flowHub,combat,loot,hubBounties}.ts`; `src/sim/{create,save}.ts`; `src/sim/systems/{rating,enemies,enemyLevelScaling}.ts`; XP block in `src/sim/tuning.ts`; `src/sim/items/{drops,tier,tuning,dynamicRarityScaling,rarityPacing}.ts`; `src/sim/economy/{index,tuning}.ts`; `src/sim/content/{contracts.ts,adapters/sector1Adapter.ts}`; `src/game/view/level/prologueMarkers.ts`; `src/game/contracts/rosterStorage.ts`; `campaign-level-pacing`, `prologue-onboarding-zone`, `progressive-rarity-unlock-pacing`, `gameplay-rulebook` changes. Shared with takeover: `src/sim/step.ts`, prologue parts of `src/game/game.ts` |
| ARPG feature gaps (`arpg-gaps`) | finale: epic `Collex-7si`, `Collex-ljme` 2.1-2.3 and 3.2 | `act4-finale` change; new `src/sim/systems/finale.ts`, `src/sim/level/wetRoomFinale.ts`; ending and Collapse in `src/game/{collapse,storage}.ts` (after world-ui's `ce9s`); its own spec changes: `bag-and-left-behind-loot`, `boss-signature-relics`, `enemy-support-roles`, `zone-points-of-interest`, `replay-goals-after-finale`, `save-recovery-and-resume` |
| All beads and changes (`implement-all`), works in unowned paths only | `impl/sector1-gate` and `impl/boss-fairness` handed to takeover; `Collex-qca0` with `dj57`; then enemy and boss behaviour of Sectors IV and V (`Collex-phn5`, `Collex-ljme` 1.x), specs that are too long (owner), zone hazards of Sectors IV and V, sim part (`Collex-ta5j.2-.4`, `cdp0.2-.4`), then `Collex-ljlz`. Paused: loot filter, path routing, NPC routines | new files `src/game/lootFilter.ts`, `tests/unit/lootFilter.test.ts`; Sector 3 behaviour and boss files in `src/sim/**` (not `systems/enemies.ts`); `src/sim/level/{placement,placementTuning,tuning}.ts`; `src/game/hud/stations/gate.ts`, `src/sim/systems/flowZone.ts`, `deployZone` in `src/game/game.ts`; new Sector 3 effect files in `src/game/view/**`; `src/sim/systems/{bossChoreography,flowBoss}.ts`, `src/sim/enemies/ecology.ts`; `src/sim/{route,nav}.ts`, `src/sim/systems/{player,npcs}.ts`, `src/sim/npc/**`, `src/sim/level/hubs/**`, additions to `src/sim/traits.ts`, `tests/unit/sim/route.test.ts`, new NPC tests; `loot-filter`, `path-routing`, `npc-routines`, `enemy-placement`, `growing-sectors` changes. Worktrees on `impl/*`; takeover lead integrates |
| Sector transitions (`transitions`), worktree agent of the coordinator, based on `impl/sector1-gate` | `Collex-kibi` complete transition test (owner), then the bugs it found: `Collex-tcmc`, `z7e0`, `ioes`, `h1q3`; then `x2f6` with `Collex-dfz0` route through Sectors IV and V, `Collex-2thy`, `Collex-nlrc` | new `sectorTransitions` tests; progress, deploy, descent and gates of Sectors IV and V; Sector progress in `src/sim/{create,save}.ts` and `src/sim/systems/{flowZone,flowHub,flowState,sector2Progress}.ts`; `applyBeatSimSideEffects` in `src/game/hud/hubInteractionRouter.ts`; `src/game/hud/stations/gate.ts`; `sector4-hub-*`, `sector5-hub-*` route requirements |
| Effects of Sectors III to V (`sector-effects`), worktree agent of the coordinator, branch `impl/sector-effects` on top of `impl/sector45-behaviours` | `Collex-dj57`, drawing of the Sector IV and V abilities and zone hazards | new effect modules in `src/game/view/fx/**` and `src/game/view/level/**`, wiring lines in their `index.ts`; not on `main` before the owner's look |
| Skill input (`skill-input`), worktree agent of the coordinator | `Collex-mnr8`, `0rl2`, `mum9`, `abl1` in batch-2; `Collex-sul4` attack lock on `impl/attack-lock`, waits for the owner's feel check | `src/sim/systems/skills.ts`; small additions in `src/game/{game,hudSync,boot}.ts`, `src/engine/input.ts` |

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
