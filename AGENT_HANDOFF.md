# AGENT_HANDOFF

Handoff between coding agents on Collex (Claude Code, Codex, Antigravity). Read this after
`AGENTS.md` and before `npx bd ready`. Whoever ends a session updates it; the owner's rule is
that it is always current.

It holds what the tracking systems do not: the state of the checkout, the rules in force that
are not yet in `AGENTS.md`, decisions and how sure we are of them, and what the next agent
cannot see. Work items themselves live in Beads and in the `tasks.md` of each OpenSpec change;
this file only points at them by id, because `AGENTS.md` allows no markdown task list outside
an OpenSpec change.

## 1. Sender, receiver, trigger

| | |
|---|---|
| Sender | Antigravity Lead, wrapping up Sector 1 Core Loop Wave 1, Library Pruning, Global `installment` → `sector` Rename & Per-Library Memory/CPU Profiler |
| Receiver | any agent opening this repository next |
| Written | 20 Dec 2026, ~14:00 |
| Trigger | Sector 1 100% Core Playable Loop Complete + Foundation Upgrade: (1) `flatbush@4.10.0` + sector gen `<43 ms` (`8669424`), `camera-controls@3.1.2` (`cameraRig.ts`), `tsl-textures@3.0.6` (`tslTextures.ts`), (2) 8-game ARPG Idea Bank (`docs/engineering/arpg-inspiration-idea-bank.md`), (3) Sector 1 Wave 2 complete (`Collex-5d20` CLOSED: 3-phase Boss 0.8s invuln+knockback, Zone Tension + `musicHook` transitions, Chassis Profiles live stats + Dr. Solis Calibration Bench FREE ≤ Lv 10 respec, campaign-paced 3/4/5 curve, T1=0 affixes progressive itemization, 125/125 `openspec validate --changes`) |
| Trace | `git log -n 10 --oneline` shows recent verified commits on `main` (pushed to `origin/main`). `npm run typecheck`, `npm run architecture:check` (441 modules, 0 violations), `npm run build`, and all 6 new Wave 1 test suites (35/35) pass. |

## 2. Rules in force (inherit these)

`AGENTS.md` is binding. On top of it the owner said, on 18 and 19 Dec 2026:

- Work only on `main`. Commit early and often with real commit messages, and raise the build number in `src/build.ts` with each batch. This replaces the branch-and-PR step of `AGENTS.md` rule 12; the file itself still has the old wording (bead `Collex-jv3`).
- **Push once an hour** (`git push origin main`, then `npx bd dolt push`), by the lead only. The sending session did this with a timer that lives only in that session: the next agent has to do it itself.
- Always use Beads and OpenSpec. Every piece of open work is a bead. All functional logic is described in OpenSpec, spec first, with many concrete scenarios.
- Beads and OpenSpec are joined with beads-plan: `npm run plan -- compile <change>` once per change, `npm run plan -- sync` before commits that touch a change (skill `beads-tasks`).
- Work by the Superpowers method (skill `superpowers`, loaded first on every task): brainstorm, plan, test first, find the root cause, verify before saying done, review.
- Several agents on one checkout follow the `multi-agent` skill: file areas, subagents never commit, the lead reviews and commits.
- For renderer, asset or performance work a subagent checks the change against `.agents/skills/performance-budgets/optimization-checklist.md`.
- Keep `README.md`, `ARCHITECTURE.md` and this file current.
- Be sparing with tokens: Haiku for plain text, logic runs and test generation; Sonnet for scans; Opus for most other work; the lead model only for the hardest task.
- Many small, documented modules; each library behind one adapter file (enforced by `tests/unit/architecture/boundaries.test.ts`).
- Be careful with shaders: this is a game, not a shader demo.
- Budgets and look decisions in `GAME.md` are the owner's. Agents never approve their own look changes.

## 3. Where things live

| What | Where | State on 19 Dec 2026 |
|---|---|---|
| Work queue and project memory | Beads: `npx bd ready`, `npx bd list --status=open`, `npx bd memories` | current. The old epic `collex-u3d` and its children are stale (bead `Collex-2d5`) |
| Behaviour | OpenSpec: `openspec/changes/<name>/`, `npx openspec list` | `openspec/specs/` is empty: no change was ever archived (bead `Collex-u6v` gives the order). 21 changes (`level-persistence` complete, 20 open) |
| Tasks of a change as beads | `npm run plan -- status` lists every change with its epic id and tasks done | 21 OpenSpec changes tracked via `beads-plan`: 19 compiled (`as-built-baseline` through `world-sector-atlas`), 2 newly added (`kinetic-editorial-ui`, `six-boss-archetypes`) pending compilation |
| Architecture | `ARCHITECTURE.md` (13 Mermaid diagrams), `npm run arch:report` | describes commit `404506f`; the gaps it found are beads `Collex-14c`, `-1mh`, `-uwl`, `-4y4`, `-ryi`, `-uoy`, `-dq2` |
| Story | ink sources in `story/*.ink`, built by `npm run story:build`, played by `src/game/story/` (inkjs) | 4 acts; open tasks in change `story-four-acts` |
| World-building engine | our own hex generator in `src/sim/level/`; cave interiors by rot.js on hex neighbours (`rotAdapter.ts`), Labyrinthos still selectable (`LABYRINTH.engine`) | hubs are one hand-built map today; change `hub-maps` replaces it with five |
| Decision engine | Sutra rule tree for enemy intent, Yuka for steering (`src/sim/ai/`, `src/sim/systems/tactics.ts`) | live for every awake enemy; Kompute unused; hub NPCs do not use it |
| Look & Design System | `DESIGN.md` (`google-labs-code/design.md` tokens), `MOOD.md` (`mood-protocol` moodboard), `style-refs/` (79 refs + `anti-01-waving-shader-slop.jpg`) and `style-refs/NOTES.md` | `DESIGN.md` linted with `@google/design.md`; `MOOD.md` links all 79 refs + anti-ref to `DESIGN.md` tokens; Build 137 wires `Collex-hw7` Poly Haven dark floors per tileset |
| Playing while agents edit | `bash scripts/build-stable.sh`, then the `collex-stable` launch entry (**port 4174**; 4173 belongs to `vite preview` and the end-to-end checks, and a server left on it makes `npm run e2e` fail to start) | the dev server on 5173 reloads on every file edit |
| Screenshots for the owner | `review/2026-12-19/{hero,minimap,character}/` (ignored by git) | before and after pictures from today's subagents |

## 4. In flight and not committed

Subagents never commit; the lead reviews, verifies and commits each result by path. If you find
these files modified and no agent running, the work was interrupted: read the bead, run
`npm test`, then finish it or ask the owner. Do not discard it.

| Work | Bead | OpenSpec change | Files in the working tree |
|---|---|---|---|
| Dark floors and a floor surface per tileset from Poly Haven textures (**wired and verified**, awaiting commit) | `Collex-hw7` | `tileset-dark-floors` | `src/game/view/level/floor/{floorSurfaces.ts,floorMaterial.ts,floorView.ts}`, `src/game/view/level/{index.ts,tilesets.ts}`, `src/engine/assets/manifest.ts`, `public/assets/textures/ph_*`, `assets-src/{manifest.json,SOURCES.md}`, `scripts/fetch-polyhaven-textures.mjs`, `tests/browser/levelView.browser.test.ts` |
| Build 137 working-tree updates (post-process fast path, Outpost-04 labels, docs & 60fps bench) | `Collex-jv3`, `Collex-20s` | `world-combat-text`, `world-sector-atlas`, `kinetic-editorial-ui`, `six-boss-archetypes` | `src/build.ts`, `src/engine/{libraryRegistry.ts,look.ts}`, `src/game/{game.ts,hud/{collapse.ts,menus.ts,strings.ts},view/actors/vrmLoader.ts}`, `src/sim/items/flavor.ts`, `tests/unit/**`, `tests/bench/sim.bench.ts`, `README.md`, `AGENT_HANDOFF.md` |

`Collex-hw7` dark floors are now wired (`TILESET_FLOOR` and `floorSurfaces.ts` connected through `floorView.ts`, `floorMaterial.ts`, and `level/index.ts`, with browser test coverage in `tests/browser/levelView.browser.test.ts`). Check `git status` before committing.

**A second agent is editing this checkout.** On 19 Dec at 19:20 Codex processes were running and the working tree held uncommitted work that is not the lead's: `.github/workflows/ci.yml`, `package.json` and `package-lock.json` (dependency-cruiser, `architecture:check`, `spec:trace` added to `verify`), `.dependency-cruiser.cjs`, `.config/wt.toml`, `docs/engineering/`, six new skills under `.agents/skills/`, `scripts/forge-*.mjs` and `scripts/fetch-*`, about 120 files under `public/assets/`, `src/engine/{assets/manifest.ts,look.ts}`, `src/game/hud/hud.css`, floor and tileset view files, `tests/unit/workflow/agenticWorkflow.test.ts`. Leave them to their author; commit your own work by path.

**Antigravity lead, 20 Dec 2026, ~14:00: clean wrap-up on `main` (pushed to `origin/main`).**
- **Owner-locked decisions & rules in Beads (`npx bd memories`):**
  - **Campaign mode only ("The Legend to Come"):** 5 Sectors × 3 Zones + Finale (`wet_room_finale`); **NO endless mode** (never add dead Endless menus). **Hard Level 30 cap:** reaching Unit Level 30 stops leveling completely; after defeating the Finale Boss, players freeroam all 5 Sectors / 15 Zones at Level 30 (current endgame), and NPCs play their post-story conversations before switching to purely functional mode once exhausted (`owner-campaign-lv30-cap-and-post-story-freeroam`). Global rename `installment` → `sector` is complete (`c952b59`).
  - **Terminology (`docs/engineering/arpg-terminology-map.md`):** Never call them "classes" — use **Chassis Profiles** (`Vanguard Breacher`, `Arc Technician`, `Optic Marksman`, zero profile-specific items). Zero fantasy/medieval terms in player-facing copy.
  - **Pre-beta rename rule (`owner-pre-beta-rename-with-refactor-subagent`):** Rename variables/entities at will pre-beta, but ALWAYS run a refactoring double-check subagent afterward.
  - **Server/Client boundary (`owner-keep-server-client-boundary-clean`):** Stay offline-first, keep pure headless deterministic `src/sim/` strictly isolated from `src/game/` + `src/engine/`, and route new HUD/view reads through `src/game/contracts/` so a Last Epoch–style Hybrid Offline/Online transport stays pluggable later.
  - **Proactive decomposition (`owner-always-decompose-open-work-regularly`):** Regularly decompose open epics into concrete, parallel-ready Beads child tasks without waiting to be asked.
  - **Sector 1 Lock-In (A1–A5):** Sequential Zone unlock (`corroded_noir` → `subdeck_media` → `cyanotype_vault`), fixed `3 / 4 / 5` one-way floors (extract saves checkpoint, death resets to Floor 1), strict character-level 6-tier rarity cap everywhere, Outpost-04 cast standardized on Pell Hargreave / Dr. Maren Solis / Vesper Kroll, UI is functional-only for now (redesign later), save format is adaptive in early dev.
  - **Enemy & Progression rules:** Fixed 15-Zone levels (`Lv 1` → `Lv 26`, finishing ~`Lv 27`) on first campaign pass, then dynamic scaling (~5–6 runs to `Lv 30` for `wet_room_finale`). Regular enemies spawn `-2..+2` around player level, Bosses always `playerLevel + 3`, frozen at spawn; level-delta damage & XP curve active; 12-affix campaign progression (Bosses 0 affixes, Rares Lv 10/20/30, Commons Lv 2/15/30, spatial anti-clumping).
- **Shipped this session:**
  - Pruned 6 unused/overlapping libraries (`@dimforge/rapier3d-compat`, `@pixiv/three-vrm`, `kompute`, `three-pathfinding`, `animejs`, `motion`), consolidated animation onto `gsap` (`src/engine/gsapThree.ts`, `src/engine/motion.ts`), and added Per-Library Memory & CPU Profiler in Debug `LIBRARY LAB` (`src/engine/libraryProfiler.ts`, `8bda10e`).
  - Global `installment` → `sector` rename across 191 files + fixed Outpost-04 Hub black ceiling baffle strip (`src/game/view/level/hubLandmarks.ts`, `c952b59`).
  - **Sector 1 Core Loop Wave 1 (all 6 Beads closed):** `Collex-5d20.1` (sequential zones, 3/4/5 floors, checkpoints, death reset, 120-step boss summon, Outpost II gate, `save.ts`), `Collex-5d20.2` + `Collex-453` (live enemy `-2..+2` / Boss `+3`, level-delta damage/XP, 12 affixes + anti-clumping, logarithmic locomotion/roaming, boss `isBoss` drops), `Collex-5d20.5` (live 3D Boss & Rare death choreographies), `Collex-5d20.6` (overlay enemy nameplates, `LV XX` badges, Energy bars, de-overlap, Options toggle), `Collex-5d20.7` (Outpost-04 station standardization + Stash/Bounty/Telemetry panels mounted), `Collex-5d20.8` (6-slot `localStorage` Character Roster & Title selector).
  - **Sector 1 Core Loop Wave 2 (`Collex-5d20` CLOSED, 100% core loop complete):** `Collex-5d20.3`/`.10` (3-phase Boss `0.8 s` invuln pulse + shockwave knockback + `6–8 m` ahead spawn + floor telegraphs), `Collex-5d20.11` (live zero-alloc `zoneTension.ts` + `zone_tension_climax` VFX + `musicHook.ts` state transitions), `Collex-5d20.4`/`.12` (live Chassis Profiles in `create.ts`/`save.ts` + Dr. Maren Solis Calibration Bench respec FREE ≤ Lv 10 / Scrip > Lv 10 synced to Roster), `Collex-5d20.15` (campaign-paced 3/4/5 Sector 1 difficulty curve), `Collex-5d20.16` (T1 Common = 0 affixes, T2 = 1–2 direct stats, conditionals deferred to T4), `Collex-5d20.13` + `Collex-qb38` (`125/125` `openspec validate --changes` passing).
  - **Foundation Upgrade (`Collex-ayai` + `Collex-3f7p` CLOSED, `8669424`):** `flatbush@4.10.0` (`tenement` 29.9 ms, `foundry` 35.5 ms, `stacks depth 10` 43.0 ms — all `< 100 ms`), `camera-controls@3.1.2` (`cameraRig.ts`), `tsl-textures@3.0.6` (`tslTextures.ts`), and 8-game ARPG Idea Bank (`docs/engineering/arpg-inspiration-idea-bank.md`).
- **Next up (ready when owner chooses):**
  - Owner playtest & visual sign-off on Sector 1 (`Collex-34x`, `dist-stable` refreshed), then **Sector 2 (Outpost II + Foundry Zones)**!
  - **Untracked parallel-session files:** Leave the 6 untracked `openspec/specs/*` directories untouched unless owned. No subagents or crons left running (Vite dev server on `5173` kept alive for local testing).

**Claude lead, 20 Dec 2026, about 01:30: owner decisions carried out (Build 149).** (1) Licence: owner chose 'AGPL, keep all'; the game is AGPL-3.0-only (`LICENSE`, `package.json`), `gsap` is the named exception in AGENTS.md rule 6, Sutra stays, Labyrinthos is removed (`10c2f34`; rot-js only, golden hashes unchanged). (2) As-built specs archived as a description of the code (`6256e90`): `openspec/specs/` holds 27 capabilities; `level-persistence` archived too. Deltas of `enemy-placement` and `smooth-frames` now carry the scenarios of the archived requirements they modify. (3) Code-wins rule adopted and applied (`e0131c4`): 26 of 28 rulebook `test.fails` are plain tests; `GAME.md` camera ranges widened to the code's values. (4) Pushed once at the owner's word (up to `efc24f3`); later commits are local. STILL OPEN with the owner: look and feel sign-offs (`Collex-34x`, nothing approved), hit-feedback numbers, the finale fight, health on equip, and the rulebook decisions listed on `Collex-nob`. RED: three economy-station rulebook tests fail since another agent's commit `b9050a8` (bead filed); another agent's change `ailment-combos-and-enemy-statuses` fails `openspec validate`. `npm run plan -- sync` unticks tasks (`Collex-n862`): do not run it on hand-ticked changes. Nothing of the lead is running or claimed.

**Claude lead, 20 Dec 2026, about 00:15: growing sectors DONE (Build 148, commit `a67cb39`).** The owner chose option C for bead `Collex-4ie` (closed). Sides: Tenement 170, Foundry 180, Stacks floor 0 186, deeper Stacks floors 196 (`STACKS_SCALING.cappedSize`); median totals 476, 548, 560, 600; packs below progress 0.25 capped at the base maximum (`OPENING_PROGRESS`). Level goldens regenerated. Verified in a clean copy: typecheck, lint, level and rulebook unit tests, boot checks and the end-to-end hunt check. Open in epic `Collex-164`: step time on an idle machine (task 4.3; a loaded run gave 6.4 ms, not usable) and the owner's sign-off (4.4). `GENERATOR_VERSION` stayed 1 because browser tests build levels with `v: 1`. Note: port 4173 is held by another agent's `vite preview --outDir dist-stable`, which blocks `npm run e2e`; the lead ran the checks on port 4181 in a copy. README has no rows for Builds 146 and 147 (another agent's builds). Nothing of the lead is running or claimed.

**Claude lead, 19 Dec 2026, about 22:15 (after the session was reopened).** Owner's orders carried out: (1) Rules changed: AGENTS.md rule 12 and 13 skills now say work on `main`, no feature branches or pull requests, push only when the owner asks; the hourly push rule is gone. (2) The Superpowers plugin (`superpowers@claude-plugins-official` 7.0.2) is installed at user scope. (3) Bugs: 24 new beads, one per bug (the bundles Collex-xrj and parts of Collex-nob and Collex-um3 were split). (4) Ideas: 17 new OpenSpec changes, specs only, each compiled into a Beads epic with `npm run plan -- compile`: menu-screen-stack, hud-viewport-scale, interface-glyphs, avatar-pose-view, loot-filter, key-rebinding, hit-feedback-table, music-score, path-routing, npc-routines, enemy-mesh-quality, act4-finale, tileset-grading, prop-scatter, landmark-light-walls, void-chasm-sky, smeared-paint. Their files were swept into another agent's commit `242541d` (build 147). Nothing of the lead is running or claimed. Waiting on the owner: enemy totals (Collex-4ie), licences (Collex-reg), archive of as-built-baseline (Collex-u6v), spec-against-code rule (Collex-nob), look sign-offs (Collex-34x); the lead's picks are in the notes of those beads.

**Claude Code lead session closed on 19 Dec 2026, about 21:35.** Nothing of it is left open: no subagent or background run, no claimed bead (all seven were released with notes; pick any of them up), both preview servers stopped (`collex-dev` on 5173 and `collex-stable` on 4174; start them again with `npm run dev` or `bash scripts/build-stable.sh`), the merged branch `fix/verify-failures` deleted locally and on GitHub, the hourly push timer cancelled. Two commits are called Build 145: the lead's (item icons) and another agent's `9041af3` (grittification pass) one minute later; the next build is 146. Verification: Build 144 passed typecheck, lint, unit, build and spec validation in a clean copy, end-to-end 7 of 8 (the hunt check waits on bead `Collex-4ie`), browser 73 tests passed with 8 files not starting under load. The latest commit `9041af3` passed typecheck, lint and spec validation; its unit run had 5 timeouts in heavy level and story tests under a load average above 20, and those files pass when run alone. A full `npm run verify` on a quiet machine is still owed (bead `Collex-ckv`).

**Lead's subagents (none commits; the lead reviews and commits by path).** None is running; everything they produced is committed. Change `item-icons` is built (42 icons in `src/game/hud/itemIcons.ts`, review sheet under DBG, ITEM ICONS); only the owner's sign-off is open. Another agent was fetching texture batches (`scripts/fetch-*-b4/b5.mjs`, `public/assets/textures/`, `assets-src/SOURCES.md`, `ASSETS_GALLERY.md`) on 19 Dec at 21:18 and had set the build number to 145 in its working tree at the same time as the lead; the lead's Build 145 commit carries that number, so the next build is 146. Things the next agent should know: (a) `tests/unit/rulebook/` holds one test per scenario of change `gameplay-rulebook`; a `test.fails` there marks a place where spec and code disagree (bead `Collex-nob`); when you fix one, turn its `test.fails` into `test`. (b) `tests/browser/kineticUi.browser.test.ts` expects the spec's 190 ms dialog settle and fails in a working tree that carries the uncommitted 160 ms edit of `src/game/hud/hud.css`; decide which is right and change the other (bead `Collex-fvj`). (c) Two specs contradict each other on healing when equipping (`level-persistence` says no, the rulebook says yes); the code follows `level-persistence`. (d) `openspec/specs/` holds two archived main specs, `story` and `growth-curves`; `as-built-baseline` waits for the owner's confirmation before it and `level-persistence` can be archived. (e) The HUD has no viewport scale: crowded at 640x360, tiny at 3840x2160 (bead `Collex-duc`). (f) `npm run plan -- sync` now retries blocked closes and names beads that wait on an unticked task. (g) The remaining open tasks of `gameplay-rulebook` are owner decisions.

## 5. Open matters that no tracker fully holds

Each has a bead; this is the context a bead title does not carry.

**Work the lead held and had not started**

- **Hub maps (change `hub-maps`, epic `Collex-tvb`).** Built by Antigravity in Build 137 (`src/sim/level/hubs/`). The lead's review found that a loaded save always reopened in the first hub; fixed in Build 141, with a boot option `depth=<n>` (hub installment 0 to 4, or stacks floor) so each hub can be looked at: `/?test=1&seed=7&scene=hub&depth=3`. Still open: a golden hash per hub, looking at each hub on WebGPU, the owner's sign-off.
- **Bigger sectors and enemy totals (`Collex-4ie`, P0, owner decision).** Build 138 made sectors 1.5 times larger and fills each by floor area up to the 600 cap, so every sector now holds exactly 600 enemies: the rising curve of spec `enemy-placement` is gone, density per area falls with depth, and the first pack of the first sector (13 strong) kills a new player in five seconds. `tests/unit/level/placement.test.ts` was loosened to accept this instead of the spec being changed. The end-to-end check `the Auditor can hunt, kill, loot and paint the floor` fails because of it and is left failing on purpose: do not weaken it. Options are in the bead.
- **Full verification (`Collex-ckv`).** Build 140 was verified in a clean copy of the commit: typecheck, lint, 732 unit tests, build and OpenSpec pass; browser tests pass after the leak fix of Build 141 (`Collex-zyk`); end to end 7 of 8 (see the line above). Not yet checked: the new `architecture:check` and `spec:trace` steps (uncommitted work of the second agent), and the look on WebGPU by eye.
- **Wall-clock tests (`Collex-20s`).** `Step budget with a full sector awake`, `a big awake crowd stays fast`, and `generating one sector takes well under 100 ms` were moved out of `tests/unit/` (keeping deterministic count/stability checks there) and added to `tests/bench/sim.bench.ts` (full-sector step `< 4ms`, 120-enemy combat crowd tick `< 4ms`, and `tenement` / `foundry` / `stacks` generation `< 100ms`).

**Handed back by subagents on 19 Dec, committed, open tasks in each change's `tasks.md`**

- **Smooth frames (`Collex-bdf`, `Collex-acg`, change `smooth-frames`).** Low and mid tiers use FXAA without MSAA, the tier is chosen at boot, resolution adapts to frame time, actors exist only near the player. Adaptive resolution is unit-tested only; nobody has watched it work in the game.
- **Hero (`Collex-72m`, change `hero-k04-rebuild`).** The old hero looked wrong because bone names were looked up with a dot (`upperarm.l`) that the skeleton does not have. Foot sliding was not re-measured after the last stride change; coat panels are stiff in spins; `story/*.ink` still says "halberd" while the weapon class is now shown as "Sonic Pole-Cannon" (owner's wording decision).
- **Minimap and fog of war (`Collex-7p4`, change `minimap-plus`).** Three fog states, overlay with zoom and pan, waypoint marker. It has its own line-of-sight code; `hexFov` in `rotAdapter.ts` should replace it. No screenshot of the fog version exists. Owner decision: should a click on the map move the player.
- **Character screen (`Collex-vfo`, change `character-screen`).** Imports d3 sub-packages directly and is on the boundary test's allowlist as in progress (`Collex-uwl`). The damage numbers use a copy of the crit formula because the simulation exports no pure damage function. In test mode the inventory key does not open it, because the frame loop that reads input does not run there; the hotbar button does.

**Owner decisions waiting**

- **Look sign-offs (`Collex-34x`)**: one bead lists every look change of the day that the owner has not seen.
- **Licences (`Collex-reg`).** `@yantra-core/sutra` and `labyrinthos` are AGPL-3.0 and this repository is public; GSAP's licence is not open source, which `AGENTS.md` rule 6 requires. rot.js now replaces Labyrinthos by default, so Labyrinthos can be dropped with one setting and one package. Sutra is live in enemy AI.
- **Balance (`Collex-8xy`, `Collex-3qw`).** The XP curve makes levels above about 35 unreachable and enemies outgrow weapon damage from level 10. Enemy density is 245 to 600 a sector.
- **Camera values outside the `GAME.md` ranges (`Collex-c0k`)**, **atlas-09 mech models** (CC0, but generated from AI images; `Collex-jha`), **CI workflow** (`Collex-wwz`), **`AGENTS.md` rule 12 wording** (`Collex-jv3`).
- **Superpowers plugin (`Collex-2g1`).** The install card was shown; installing is the owner's click. Until then agents use `.agents/skills/superpowers/`.
- **Codrops performance article.** Its site blocks AI agents; the owner would have to paste its rules.

**Things that look done and are not**

- `README.md`, `src/engine/libraryRegistry.ts` and the debug atlas still list libraries as loaded that little or nothing calls: Kompute is test-only, `@pixiv/three-vrm` is dead (`Collex-a5x`), the navmesh is built and never queried (`Collex-meq`), Rapier downloads 4.3 MB and steps a world nothing reads (`Collex-a2n`).
- Skills and code disagree in places the architecture pass found (`Collex-dq2`): the hot-swap contract is not built, `game-systems` names nanoevents while systems use `sim.events`, `AGENTS.md` names recast-navigation while the game uses its own flow field, `GAME.md` names Neutral or AgX tone mapping while `look.ts` uses ACES.
- `AGENTS.md` is at 11,846 of 12,000 characters. Put new detail into skills.
- beads-plan (`Collex-bih`): needs Go to install; its repository has no licence file although its README says MIT; its `view` command does not work with bd 1.4.0, so `scripts/plan-change.mjs` does the syncing.
- Changes `bigger-sectors`, `hub-maps`, `character-screen`, `minimap-plus`, `smooth-frames` and `hero-k04-rebuild`: check `npm run plan -- status` and compile any that show "not compiled".

**Standing goal.** On 19 Dec 2026 the owner said: work through everything in Beads and OpenSpec without stopping, and start finding and creating real artwork. The wishlist verdicts are in `npx bd memories` (search `rejected`).

## 6. How sure we are

| Claim | Basis | Confidence |
|---|---|---|
| Frame rate was already 60 fps; the stutter was crowd animation at 15 poses a second | frame intervals measured on the production build on WebGPU, then the fix measured | high for the cause found; the owner has not confirmed it feels smooth |
| Smooth-frames numbers (scene objects 10,884 to 1,154 on ultra) | one Opus agent on a busy machine | counts high, timings about plus or minus 1.5 ms |
| rot.js caves depend only on our seed | library source read, 300 seeds swept, tests | high |
| The new hero is within budget | a test asserts at most 15,000 triangles; exact counts not recorded | medium |
| Subagent browser tests pass | each agent ran its own files; the lead ran the unit suite on the combined tree | medium until `Collex-ckv` is done |
| Library use status in section 5 | a Sonnet audit that read import and call sites; one of its claims was wrong | medium: re-check before deleting anything |
| Licence facts | `package.json` of the installed packages | high for Sutra, Labyrinthos, GSAP, rot-js |
| Style scores | one Opus agent, software-rendered captures | medium to low for UI |

## 7. What this handoff does not carry

- Session scratch files: raw captures, vetting downloads, the Superpowers and beads-plan clones. The pictures worth keeping were copied to `review/2026-12-19/`.
- The full text of the subagent reports. Their conclusions are in bead notes, `tasks.md` files and `bd memories`.
- The owner's wishlist pastes in full. Every item has a bead or a memory, but the owner's emphasis does not.
- Hosts that must not be fetched are in `bd memories` (search `robots`).

## 8. Keeping this file honest

Update sections 1, 4 and 5 whenever a commit lands, an agent starts or stops, or the owner
decides something. Remove a matter from section 5 when its bead closes. If this file and Beads
disagree, Beads is right and this file is stale: fix it in the same commit.
