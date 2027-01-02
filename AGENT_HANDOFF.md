# AGENT_HANDOFF

Handoff between coding agents on Collex (T3 Code, Claude Code, Codex, Antigravity, Gemini CLI, Cursor). Read this right after `AGENTS.md` and before `npx bd ready`. Whoever ends a session updates it; the owner's rule is that it stays current.

This file holds what the tracking systems do not: the verified state of the checkout, active owner rules and decisions, architecture invariants, and what the next agent needs to know immediately. Work items themselves live in Beads (`npx bd ready`) and in each OpenSpec change's `tasks.md`; this file only references them by ID (no markdown task lists outside `openspec/changes/*/tasks.md`).

---

## 2 January 2027 — hub telescreens, NPC approach, smooth loader, full 3-way input parity & architecture audit

Archived OpenSpec change `hub-visibility-and-input-parity` and closed `Collex-2thv` (`.1`–`.19`). Open follow-up Beads: `Collex-61s3` (P1, `vite.config.ts` `$initial` chunking / lazy `contracts/reviews`), `Collex-u15x` (P1, `.kit?raw` async assets), `Collex-uyo9` (P2, consolidate `GLTFLoader` / residency tracking), `Collex-pu7s` (P2, move `reviews*.ts` & split `src/sim/systems`), `Collex-ech1` (P2, Sector-Pack modular preloading). `Collex-z9ut` stays deferred pending upstream `@beads/bd` embedding Dolt >= 2.9.0.

- **Hub telescreens (`lightWall.ts`):** All 5 hubs (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, `hub_collapse`) now place exactly one camera-facing `north` wall (`outerNorthRun` for Hub 5's stepped rotunda edge), never unseen `south`/`east` walls, with `>= 1.0 m` floor clearance and Hub 1 unchanged (`scene-hub.webp` green; `tests/golden/levels.json` and `QUALITY[*].resolutionScale` untouched). Visual captures of all 5 hubs inspected.
- **NPC approach & talk icon (`operatorStand.ts`, `nearStation.ts`, `operatorTarget.ts`, `clickOrders.ts`, `hubLabels.ts`):** Unified operator stand offsets across Hubs 0–4, added `NPC_TALK_REACH` (`{ click: 2.35, arrive: 2.15 }`) and live roaming `hubCrew` target tracking on click, and gated `talkKey` on `PLAYER.stationRange` (`3.5 m`) of the speaker (or desk for roaming `hubCrew` whose desk label is replaced by their crew nameplate) so `hub-prompt` and floating nameplates agree.
- **Smooth loading circle (`loadingCircle/{run,index,paint}.ts`, `introLoader.ts`, `placeDownloads.ts`, `levelViews.ts`):** Worker keeps animating through `holdAtFull`/`finish()` at a `16 ms` fallback tick with `1280 px` canvas cap, crash recovery, static hex + `globalAlpha` painting (no per-frame `rgba(...)` churn), smoothed boot percentage readout, and macrotask yields between warmup/rebuild steps.
- **Full 3-way input parity (KB+Mouse, KB-only, Gamepad):** Expanded `MenuAction` + mapping-agnostic `menuPadMask`/`pollMenuScroll`, restored zero-allocation `pollGamepad()` loop (`src/engine/input.ts`, 498 lines), window-wide `Mouse3`/`Mouse4`, `L3` / `[`/`]` zoom, `uiNav.ts` (spatial 2D grid nav + sequential legacy `next`/`previous` + sliders/selects/tabs/scroll regions), `keyWalked` aim isolation in `playerInput.ts` (stationary cursor keeps aiming during `WASD` + `skill1..4` until keyboard attack `J`), `.bag` `tabindex="0"` kept for Axe `scrollable-region-focusable`, `panelToggles.ts` extracted (`src/game/hud/index.ts` down to 466 lines), and `flow.dispose()` + `disposeKtx2Loader()` wired.
- **Dependencies & architecture (`docs/engineering/architecture-audit-2027-01-01.md`, `ARCHITECTURE.md`):** 61/61 root deps at latest, 0 CVEs, 361 verified signatures (110 attestations), telemetry off; updated stale skill pins; eliminated `game, game/contracts, game/view` folder cycle via `src/shared/tilesets`; added `src/shared/` OPA policy rules (`55/55`); `bossMaps.ts` `ImageBitmap.close()`; `heroFile.ts` GLTF dispose. (`sectorStepHandlers.clear()` in `src/sim/content/registry.ts` remains deferred until built-in step handlers move out of module top-level side effects.)
- **Verification:** `npm run verify` exited `0` — `typecheck`, `lint` (`3,753` files), `depcruise` (`2,287` modules, `0` violations), `size:check` (`2,243` files, `0 > 500`), `policy:check` & `policy:test` (`55/55`), `build`, unit `996/996` active files (`9,971 passed | 15 skipped`), Chromium `239/239` active files (`1,977 passed | 103 skipped`), Playwright E2E `110/110` (`36.8m`), `openspec validate --all` (`199/199`), `spec:trace` (`0` gaps / `0` regressions), `spec:coverage` (`0` open across `3,068` scenarios), `security:check` (`0` vulnerabilities), `health` (`0` required failures).

---

## 1 January 2027 (late) — texture sharpness, full-screen travel, silhouette AA & dialogue fix

Verified on `main` across all 10 completed beads (`Collex-ewe2`, `Collex-l6hc`, `Collex-l6hc.1`, `Collex-2sfm`, `Collex-gr72`, `Collex-iymo`, `Collex-q1ns`, `Collex-9lsq`, `Collex-9ql9`, `Collex-xf01`). Only `Collex-z9ut` remains deferred pending an upstream `@beads/bd` release embedding Dolt >= 2.9.0.

- **Blender 3D UV packing & GLB re-bakes (`Collex-ewe2`, `Collex-gr72`, `Collex-iymo`):** `scripts/blender/machine_bake.py` now uses Blender 5.3 concave packing (`margin_method='ADD'`, `shape_method='CONCAVE'`) + `SLICE_INDEX`/`SLICE_STEP` per-station baking + `parent_clear(type='CLEAR_KEEP_TRANSFORM')` high-poly join. `devices/gallery.glb` is `2048 px` (`140.2 px/m` world-space, UV fill `23.4% → 57.9%`, `1.334 MB`), `devices/foundry.glb` is `1536 px` (`266.2 px/m`, `768.3 KB`), all 4 `props/grit_station_*.glb` carry their own `1024 px` sheet (`162.2–192.9 px/m`, UV fill `5.7–8.8% → 67.5–76.8%`, total `-219 KB` to `1.37 MB`; `stationsView.ts` groups per station type, obsolete `splitAtlas` removed from `scripts/vite-packAnims.mjs`). Nine landmarks re-baked (`biome_corroded_pylon`, `subdeck_numbered_column`, `biome_ferrofluid_vat` at `1536 px`); `field/{trace_mid,witness_mid}.glb` raised `768 → 1024 px`.
- **Surfaces, atlases, media & procedural LUTs (`Collex-ewe2`):** `forge_drafting_vellum_{color,normal,orm}.{webp,ktx2}` upgraded `1024 → 2048 px` (`341.3 px/m`, 12-mip KTX2); `arsenal_{color,relief}.webp` `3072×1536` (`768 px/tile`) and `_mid` `2048×1024` (`512 px/tile`); `wear.webp` `2048×2048` (`256 px/decal`); `grain.webp` `1536×3072` (`768 px/layer`); `inventory.webp` `2560×1024` (`512 px/tile`); `library.webp` stayed `512 px/layer` and `metal_floor` untouched. All 20 `murals/*.webp` upscaled to `1536×768` (`oiiotool lanczos3` + OKLab hue-ray snap, WebP `smartSubsample: false`, `4.018 MB`) and all 8 `transmissions/*.webm` to `1280×640` (`5.934 MB`, silent VP9, metadata preserved). `tslTextures.ts` baker split into `src/engine/materials/wearLut.ts` (`512 px`, mipmaps, anisotropy 4); `wearAtlas.ts` `1024 px` (`196.9 px/m`); `paintGrain.ts` `512 px`; `liveScreens/sheet.ts` `DENSITY=2` (`1920×1056`); `QUALITY.mid.shadowMapSize` `1024 → 2048` (`resolutionScale` and `TEST_QUALITY` unchanged).
- **Gameplay, UI & hygiene (`Collex-l6hc`, `Collex-2sfm`, `Collex-q1ns`, `Collex-9lsq`, `Collex-9ql9`, `Collex-xf01`):** Unified full-screen orbital loader (`full-screen-travel` archived, `loading-circle` `Consistent travel` covered), Outpost II dialogue stability fix, `src/engine/playerEdges.ts` selective anti-aliasing near K-04, unused code/warning cleanup, and `placeDownloads.ts` `prepared` guard after `fetchNow`.
- **Budgets & verification:** All 21 places `< 12.00 MB` (`projection_sanctuary` `11.43 MB`, `TITLE` `18.42 / 25.00 MB`, cold start transfer `23.02 MB`). Fresh checks: `typecheck`, `lint` (`3,746` files), `depcruise` (`2,283` modules), `size:check` (`2,239` files), `policy:check`, `policy:test`, `build`, unit `994/994` active files (`9,958 passed | 15 skipped`), Chromium `238/238` active files (`1,965` + `itemInspector` `9/9` = `1,974 passed | 103 skipped`), E2E `109/110` + verified `tests/golden/scene-hub.webp` update (`322 px`, strictly on the 4 re-baked stations) + `test:visual` `5/5`, `openspec validate --all` (`198/198`), `spec:coverage` (`0` open across `3,068` scenarios), `spec:trace` (`0` gaps). Fresh Outpost III & IV captures inspected locally in `review/2027-01-01/texture-sharpness/`.

## 1 January 2027 — campaign release and spec reconciliation

The deployed game includes the autorun wall stop, outpost nameplates, level gains and Zone loot notices, updated figures, service fittings and skyline. A held click into a blocked corner must settle to idle. The regression lives in `tests/e2e/autorun-wall.spec.ts`. Level and loot notices stay silent. A run restored from a save without a tally counts only subsequent drops.

`npm run verify` passed on `c0eeef8c1` with 9,940 unit, 1,967 Chromium and 110 end-to-end passes. The 16 changes archived on 1 January had 119 reconciled tasks and 326 verification rows. Their consolidated specs cover 3,059 scenarios across 198 capabilities. Beads 1.5.1 is installed through npm and Homebrew. The shared database is on schema v75 (Collex-gpxj). Upgrade older clients before syncing. The standalone Dolt CLI is 2.9.1. Both Beads builds still embed Dolt revision `05e6bceb1a21`, so Collex-z9ut remains deferred.

[Early fight measurements](docs/engineering/first-kills-2027-01-01.md) and [the 190-enemy stress run](openspec/changes/archive/2027-01-01-hero-motion/crowd.md) document remaining frame spikes. The normal 50-enemy checks passed. The stress run did exceed 16.7 ms at p95. Review-only weather and machinery recordings remain outside the live mix.

## 31 December 2026 — early play

[Current campaign measurement](docs/engineering/campaign-2026-12-31.md) covers the compact maps and final boss. [Early loading](docs/engineering/early-loading-2026-12-31.md) covers the initial runs and three new paired starts with HTTP caching. Packing recorded effects saved 944 ms on the median first download. Overlapping scene preparation and decoding enemy maps before GPU upload saved a further 1378 ms to title in three paired production runs. The owner prioritizes smooth movement over a shorter wait. Entry frames now settle behind the loading circle. Title time and an occasional hub frame over 33 ms remain open under Collex-sc6h. Kroll, Pell and Solis have revised first-hub lines and radio exchanges with the same Ink IDs, choices and progression. The [BVH test](docs/engineering/motion-2026-12-31.md) retained the current K-04 movement.

## 30 December 2026 — integration after 9d89148a6

The shared checkout is ahead of the published game. The 258 direct worker records include older passes over the same files. Use the current files and the final captures when an earlier report disagrees.

- **Characters and equipment.** All 20 weapons and both upper-tier armour sets are enabled. The last rifle, baton and Legendary guard corrections are in the tree. The arsenal worker reported 96 unit passes and a browser pass. The final captures are under `review/2026-12-30/impossible-arsenal/final/`. The rebuilt arsenal paint mapping and the canister finish test supersede the earlier mast failure.
- **World and combat.** The five station groups, furniture, sector figures, movement changes, 17 boss entrances and the Wraith are integrated. The Wraith's mask still catches strong glare under a lamp. See `review/2026-12-30/bosses/wraith/`. The eight browser suites that cover these areas passed 84 checks. The review limits changed in the shared tree. The empty-room brightness minimum for the Ochre Sovereign is now 34, other dark-floor bosses still use 40. Unlit metal allows a faint sheen, and repair sites allow 1,300 triangles within the same total scene limit.
- **Entry and HUD.** The circle, entry cameras and wider map are in 9d89148a6. The streak review helper now lives in sim/systems. See `review/2026-12-30/combo-counter/` for the text-size and four-digit checks. The performance worker measured zero late requests and zero new game pipelines in four Zone 0 runs. The HUD warm-up removed the reveal spike in one follow-up walk. The earlier High sample reached 38 ms. A later WebGPU walk per tier held 60 FPS on Mid and High, p95 16.9 ms, maxima 29.5 and 29.4 ms respectively, with no late requests or new game pipelines. These walks predate the furniture warm-up change. Shared rig, animations and K-04 files download once before the title. All zone download tests and late-model checks passed after the split. Cold start and the early combat hitch are tracked in Collex-sc6h and Collex-tulf.
- **Equipment rules.** Collex-7rtt.1 and `openspec/changes/gear-affix-budgets/` cover all six tiers, saves and benches. The Press Badge has 12 base retention. Boss and finale health were retuned for lower damage. The old Artifact sockets are recovery-only. The new change contributes no gaps to the scenario trace. The arrival and loading changes now have verification tables too. The scenario trace is being reconciled separately.
- **Learning the outpost.** Collex-mhle.1 uses per-character story memory. Kroll gives the first destination and Pell teaches healing. On the normal route, returns 4 and 12 are quiet. At campaign scaling all five gates carry the same folded service list. The first call explains scaling, then the next completed runs explain sockets, partners and trials separately. The title still offers an optional play style. Check normal play for onboarding because test mode bypasses progressive hiding.

## Build 131, 30 December 2026 — paint, neon, menus, Sector I bodies, eight roadmap changes

- **Story gate (Collex-lmg8):** service stations greet before they open, so chapters 2, 6, 7 and 14 start and the finale can be reached. `tests/unit/story/serviceChapters.test.ts` plays them with the real story. Keep that greeting.
- **LORE.md** holds the whole story with sources. Read it before you name an Artifact or write dialogue. Section 10.2 names the version that holds where the story used to contradict itself.
- **Item names (Collex-wsqp):** a name says what the item is. Old saves get the new names through `src/sim/items/renamedItems.ts`.
- **Figures:** Sector I is rebuilt, Sectors II to V, finale and Outpost people are open (`art-direction-overhaul` 1.4 to 1.7). The method is in `scripts/blender/README.md`.
- **Next look work:** `grit-and-line` (Collex-pmil). The owner likes the tilesets: keep them distinct, their heavy improvement is a later step.
- **Pictures for the owner come from the graphics card.** Windows Brave, headless, over WebGPU at ultra takes about 20 s per picture. The software renderer hides real faults, such as a hit that turned the hero into a white cut-out.
- **First floor is fair (Collex-6ift):** 48 of 51 new characters, with or without the prologue, clear Corroded Noir at the first try. The level 1 debug build is naked on purpose; do not judge the start of the game with it.
- **Builds from an export:** `public/assets` may be a link there. `scripts/vite-devdata.mjs` copies the files behind it; before, such a build wrote into the source folder.
- **Archive order:** `rarity-roles` before `bench-preview`.

## Build 123, 30 December 2026 — equipment and installations

The Blender authorship path is in `scripts/blender/README.md`. Rebuild the linked kit after changing a collection. The runtime shares topology, retains existing rig axes and uses one screen decoder per active room. In Debug → REVIEW inspect the rack, walk across the Gallery entrance, then toggle reduced motion. Check the five combat sectors for crowd and hazard budgets. No music was added.

## Build 122, 30 December 2026 — outpost and travel pacing

Collex-0g6z. Debug → REVIEW → talk. Check numbered answers, service headings and stock previews. Travel attracts one nearby campaign pack during a lull. The field uses navigation cost, so enemies beyond a long detour wait.

## Build 121, 29 December 2026 — campaign gear pacing

Collex-g3cd.1. Debug → REVIEW → loot-filter for comparisons. Campaign pacing uses the halberd upgrade check on a full seed 7 clear. Floor bosses use elite gear rolls and keep their material payout. Zone bosses still use boss rewards. The Foundry has single tier rolls, while other sectors include double-rolling heretics.

## Build 120, 27 December 2026 — ground gear comparison

Collex-iehc. Debug → REVIEW → loot-filter. Ground gear previews use combat sheet values before conditional effects. Keep full, compact and hidden filter actions separate. Reused buttons must clear stale comparisons and preserve the pickup ID.

## Build 119, 27 December 2026 — long chases

Collex-23wm and Collex-tulf. The 60-step navigation field stays bounded. Awake campaign enemies share an extended field when needed. The last five also supply the radar trail, including a way to fixed turrets. Seed 7, level 10 Optic Marksman, Ferrofluid Forge now clears floor 3 after previously stalling for three minutes. The reward ledger only copies at save boundaries.

## Build 118, 27 December 2026 — compact combat floors

Collex-l5iy, Collex-m12n, Collex-bllx and Collex-ccf0. Combat generation v2 keeps Zone 0 and hub layouts intact. Floor entry selects whole packs at levels 1, 6 and 11. Keep their order stable for paid kill records. All fifteen unique clears activate scaling before the finale. Debug REVIEW has the Corroded Noir opening and Tenement cave. U issues cursor orders unless rebound and J stands and attacks. Ordinary campaign boss rewards consider bag and equipped levels after rarity selection, before signature drops.

## Build 117, 26 December 2026 — controls after travel

Collex-sk2b. Build 116 reproduced the missing buttons with cosmetic filters for `ad-slot` and `ad-row` on entry to Sector I from Outpost-04. The health and energy bars stayed visible. The action dock now uses `dock-*` classes throughout. Keep the existing test IDs and Zone 0 gating. The gate test applies the conflicting rules and checks attacks, dodge, all four skills and K. The separate keyboard hint strip is unchanged.

## Build 116, 26 December 2026 — loading and combat performance

Local verification passed with 6,617 unit, 1,361 Chromium and 108 end-to-end tests, 160 OpenSpec items and no traceability gaps.

- **Collex-5fos** warms terrain temporarily masked out by the opening camera and paints a tiny circular canvas at boot to prepare the minimap. In paired cold WebGPU runs the worst frames at the two reveals fell from 100.1 and 83.3 ms to 16.8 and 16.7 ms. Neither backend created a pipeline after the loading overlay disappeared.
- **Collex-7qgn** uses a repeating alpha mask for the Friction scanlines. The first activation took 16.8 ms on both backends. On the RTX 5090, seed 7, mid tier and 50 enemies added, the 600-frame WebGPU fight averaged 16.81 ms with 16.8 ms p95. The separate first-kill hitch around frame 20 remains (66.7 ms worst). At 4× CPU throttling the same fight exceeded the frame and simulation budgets.
- **Collex-6u2z** loads three colour maps for the shared prop kit. Keep full floor and wall sets. With a fresh profile at 50 Mbit/s, the prologue on WebGPU transferred 8.40 MB including the title. In the paired run it opened 3.35 s after confirmation and 5.65 s from navigation including character creation. The latter still exceeds 5 s. A separate 33–50 ms gap can occur early in the flyby.
- Hardware evidence is in `review/2026-12-26/build116/` locally. Use live Brave without test flags to measure KTX2 downloads. Test mode and the WebGL 2 fallback use WebP.

## Build 115, 26 December 2026 — bug and performance pass

**Nothing in flight.** Collex-4wbu, Collex-whid, Collex-zall, Collex-qcz1, Collex-px9u and Collex-wcw9 are closed.

- **Crash while shooting (Collex-4wbu, in the game since `6c24cd0b`):** `PointGrid.reserve()` lost the list of used cells when it grew, so after a level with more than 256 props the next level read props that did not exist (`projectilesIndex.ts`).
- **Stale stash details (Collex-whid):** the change checks in `observations.ts` and `panelKeys.ts` ignored calibration, affix values and socketed gems.
- **Boss hitch (Collex-zall):** the first boss to notice the player took 9–11 ms of one step to find its floor. `openFloor` is about three times as fast, `enterLevel` prepares it, `warmCombat` warms the code. Same routes in 144,000 compared calls. Steps that took 9–17 ms now take 2–3 ms.
- **Memory (Collex-qcz1):** three r188 keeps a render object for every drawn mesh until its **material or the mesh itself** sends `dispose`; disposing the geometry is not enough. Use `dropDrawn` / `forgetDrawn` (`src/engine/forgetDrawn.ts`) for meshes that leave for good while their material stays. Not for pooled meshes. On hardware the count now stays level over four rounds of five places. The simulation's own growth levels off at about 44 MB.
- **First-start notice removed (Collex-px9u, owner):** archived change `drop-first-start-notice`.
- **Lazy panels:** a failed download is tried again at the next opening, not on every update.
- **Newest versions, no CVEs, no telemetry (Collex-wcw9, owner):** `npm run security:check` audits both lockfiles, checks package signatures and the usage-reporting setting of OpenSpec, Beads, Dolt, GitHub CLI and Homebrew. `node scripts/telemetry-off.mjs` (part of `scripts/setup.sh`) turns them off. CI audits both lockfiles. `attachErrorCollectors` in the E2E tests fails on any request to a foreign host. The Nx folder pins `minimatch` until Nx moves off the affected version, and keeps TypeScript 6.0.3 because Nx needs the compiler API that TypeScript 7 lacks. After `openspec update` with the default profile, remove the extra frontmatter fields (skills keep `name` and `description`).
- **Known and left alone:** the first WebGPU fight can still have one or two late frames of 33–67 ms. The game runs 6–8 ms of script in them and creates no pipeline, texture or large buffer.
- Beads 1.4.2 (newest) embeds an October Dolt with known flaws that this setup does not reach: Collex-z9ut. Verified: 6,613 unit, 1,359 Chromium and 108 E2E tests, CI green on `06ac32cf`.
- `vite preview` needs the same `COLLEX_E2E_PORT` as the build. Without it, it serves the old `dist` without a warning.

## 26 December 2026 — Replay, WebGPU Compute Particles, BatchedMesh Props, GPU Auto-Cal, KTX2 Surfaces, Anti-Pop-In Polish & Map 1/2 Mechanic Gates

**Nothing in flight.** Archived OpenSpec change `replay-compute-batched-autocal-ktx2` (`2026-12-26-replay-compute-batched-autocal-ktx2`) and closed `Collex-k7nk` (`.1`–`.5`; `npx bd ready` = 0 open issues):

- **Deterministic Input Replay (`Collex-k7nk.1`):** Pure delta-encoded recorder, Zod-validated serializer/parser, and deterministic `runReplay` player (`src/sim/replay.ts`) + live loop wrapper (`src/game/game/replayRecorder.ts`, `loop.ts`).
- **WebGPU Compute Particles (`Collex-k7nk.2`):** TSL `compute()` + `StorageInstancedBufferAttribute` particle layer (`src/game/view/fx/computeParticles.ts`, `fx/index.ts`), auto-disabled on WebGL 2 (`?forceWebGL=1`) and `reducedMotion`.
- **Single-`BatchedMesh` Kit Props (`Collex-k7nk.3`):** Collapsed all shared-material shadow-casting kit prop kinds into one `THREE.BatchedMesh` (`src/game/view/level/props/propsView.ts`, `props-kit-batched`), cutting kit prop draws from N → 1 with per-instance culling and breaking intact.
- **Silent First-Boot GPU Auto-Calibration (`Collex-k7nk.4`):** Bounded 4-frame probe (`src/engine/gpuProbe.ts`, `src/game/boot/gpuAutoCalibrate.ts`, `boot/index.ts`) selects initial quality tier on first visit while honoring stored settings, `?quality=`, review, and `?test=1`.
- **KTX2 PBR Surface Streaming (`Collex-k7nk.5`):** Generated 82/82 `.ktx2` siblings in `public/assets/textures/` (documented in `assets-src/SOURCES.md`) and wired `.ktx2` streaming in `loader.ts` / `ktx2.ts` for WebGPU hardware block-compression (`BC7`/`ASTC`/`ETC2`/`S3TC`), falling back transparently to native `.webp` on WebGL 2 / `?test=1`.
- **Visual Fidelity & Anti-Pop-In Polish:** Pre-loaded GLB props start solid (`propReveal = 1`, eliminating mid-flyby shader recompiles); raised crowd LOD rings (`midDistance: 18 m`, `farDistance: 28 m`) and `hideDistance: 42 m`; moved hit flash/flinch/squash above mixer-skip gate (60 Hz hit reactions); raised `shadowCasters` (`mid: 8`, `high: 12`, `ultra: 16`) and `SHADOW_RANGE2: 26 m` (actors + drones); pinned `mid`+ bloom resolution steadily at `0.5`; added smooth `reduced-motion`-safe fade-in to Field Guide toast and hub/enemy nameplates.
- **Tighter Map 1 & Map 2 Onboarding Gates:** `getOnboardingStage` (`src/sim/systems/onboardingStage.ts`) now gates strictly by real map clears (`sectorsCleared >= 1` for Stage 2, `>= 2` for Stage 3); before Map 1 hides salvaging (`bagToolbar.ts`), `[K] SKILLS` (`actionDock.ts`), socketing (`inventory/panel.ts`), and Stash Compactor (`stashPanel/panel.ts`); Loadout Presets and Build Stat Radar unlock after Map 2 (`?test=1` bypasses to Stage 3).
- **Scaling & Playthrough Verification:** Fixed melee `isLineClear` check in `src/sim/autoplayBot/lookAround.ts`; **38/38** playthrough & level-gap template checks (`npm run test:playthrough`), `floorDifficultyLive` (3/3), `finaleLength` (4/4 weapons), `typecheck`, `lint` (2,697 files), `architecture:check` (1,635 modules, 0 violations), `policy:test` (53/53), `build`, **729/729** unit suites, **173/173** Chromium browser suites, **110/110** Playwright E2E tests, **160/160** OpenSpecs, and `spec:trace` (0 gaps) passed.

## 26 December 2026 — Asset Compression (KTX2 + Prop GLBs), Crowd Anim LOD, Level-Gen Worker, Boot Split & WebGPU Tuning

**Nothing in flight.** Archived OpenSpec change `asset-compression-crowd-worker-and-split` (`2026-12-26-asset-compression-crowd-worker-and-split`) and closed `Collex-kvoa` (`.1`–`.5`; `npx bd ready` = 0 open issues):

- **KTX2 Transcoding & Prop GLB Optimization (`Collex-kvoa.1`):** Copied Three.js Basis transcoders to `public/basis/`, added lazy `src/engine/assets/ktx2.ts` (`initKtx2Support` wired after `renderer.init()` in `renderer.ts` and attached to `GLTFLoader` in `loader.ts`, `.webp` fallback intact), added `scripts/assets-ktx2.mjs`, and re-optimized all 29 oversized prop GLBs (> 250 KiB) in `public/assets/props/` with `gltf-transform` (**16.51 MB → 9.43 MB, -42.9% / -7.07 MB**, 0 validation errors).
- **Distance-Tiered Crowd Animation LOD (`Collex-kvoa.2`):** Added 4-ring mixer cadence in `src/game/view/actors/crowdDraw.ts` + `tuning.ts` (60 Hz near `<= 12 m`, 30 Hz mid `12–22 m`, 20 Hz far, 10 Hz off-screen; skips off-screen squash/lean/flash; bit-identical in `?test=1`). Cuts 100-actor mixer updates by **37.2%** and 150-enemy bench mixer updates by **41.9%** (**34.7% faster**).
- **Off-Main-Thread Level-Gen Web Worker (`Collex-kvoa.3`):** Added `src/game/game/levelGen.worker.ts` + `src/game/game/levelGenAsync.ts` with a 3-entry speculative LRU cache (`src/sim/level/index.ts`), Title-screen idle pre-generation (`placeDownloads.ts`), and automatic synchronous fallback in Node/`?test=1`.
- **Boot Bundle Splitting (`Collex-kvoa.4`):** Split `worldMap`, `outpostPanels`, `stations/index`, `skillLoadoutPanel`, and `controlsHelp` into lazy dynamic `import()` chunks (`src/game/hud/lazyPanels.ts`, `lazyPanelCache.ts`) with idle pre-warming. Boot gzip dropped **-30.8 KB (`955,184 B → 924,413 B`)** (`index-*.js`: `183.5 → 143.5 KB` gzip).
- **WebGPU Hardware Tuning & Stress Telemetry (`Collex-kvoa.5`):** Added tier-aware bloom `resolutionScale` (`0.5` standard/golden, `0.35` on non-test low/adaptive-scaled mid) in `src/engine/look.ts`, stationary sub-texel shadow-follow guard in `src/game/view/level/lights/keyLight.ts`, live backend/VRAM/adaptive-scale telemetry in `src/game/hud/debug/stressBenchTab.ts`, and `scripts/profile-webgpu.mjs`.
- **Verification:** `typecheck`, `lint` (2,687 files, 0 warnings), `architecture:check` (1,630 modules, 0 violations, 1,597 files pass `size:check`), `policy:check`, `policy:test` (53/53), `build` (`924,413 B` gzip <= `960 KB`), 724/724 unit test files (6,496 tests), 173/173 Chromium browser suites (1,373 tests), 110/110 Playwright E2E tests (all 5 `@visual` goldens pass), `openspec validate --all` (159/159), and `spec:trace` (0 gaps) passed.

## 26 December 2026 — 60 FPS Crowd Performance, Exploit Hardening, Zero Telemetry, Stress Room & Craft Polish

**Nothing in flight.** Archived OpenSpec change `performance-stress-room-and-polish` (`2026-12-26-performance-stress-room-and-polish`), closed `Collex-3s5v` (`.1`–`.10`) and resolved all remaining owner/hosting beads (`collex-u3d.2`, `collex-u3d.14`, `collex-u3d`; `npx bd ready` = 0 open issues):

- **Zero telemetry & exploit hardening (`Collex-3s5v.1`, `Collex-3s5v.2`):** Disabled OpenSpec CLI telemetry/update checks (`OPENSPEC_TELEMETRY=0 OPENSPEC_NO_UPDATE_CHECK=1 DO_NOT_TRACK=1`) in `package.json`, `scripts/impact-plan.ts`, `.github/workflows/ci.yml`, and `.github/workflows/deploy.yml`, guarded by `tests/unit/security/noTelemetry.test.ts`. Closed all 12 combat, progression, economy, and save exploits with TDD suites (`combatProgressionExploits.test.ts`, `economySaveExploits.test.ts`).
- **Brief randomized place-entry glitch bursts (`Collex-3s5v.3`):** Added a 10-effect composable 170–310 ms arrival burst deck (`src/game/overlays/entryGlitchBurst.ts`) inside `orbitalTransitionOverlay.ts`, bypassed under `?test=1`, `reducedMotion`, and `reduceFlashing`.
- **Intensive 60 FPS optimization with zero visual fidelity loss (`Collex-3s5v.4`–`Collex-3s5v.7`):**
  - *Sim:* `fillField` **3.41 → 0.81 ms (4.2× faster)**, `descent` **3.2× faster**, `120 awake combat crowd` **1.44 → 0.55 ms**, `generate, tenement` **71.3 → 30.8 ms (-57%)**, `foundry` **85.5 → 36.6 ms (-57%)**, `stacks` **104.3 → 57.2 ms**, `20/200 shots` **3.41×/2.34× faster**; eliminated full-map walkable-tile clone spikes on kills.
  - *Renderer & Three.js r188:* Split solid black wall ceilings onto position-only unlit `MeshBasicNodeMaterial` + greedy interior void caps; deduplicated `tslClouds`/`tslRust`; uniform-instance `If`/`ElseIf` in `SpriteBatch`/`DecalBatch`/`ailmentSurface`; `WorldTextLayer` LRU + CPU glyph stamps; 52→18 bone crowd rig pruning + flying-kit mixer skip; inline 3-tap `rgbShift`; `foundryHazardView` 76→9 instanced draws; removed duplicate `QuarksFx`; bounded `addUpdateRange` ×12; fixed GLTF/skeleton/weapon-cache/`playerGlowRig`/hidden-tab/async-disposal bugs. Sector I + 50 enemies + boss: **113 → 94 draws (-17%)**, **287k → 220k tris (-23.3%)** on `mid` (**-42.1%** tris on `low`).
  - *HUD, Audio & First-Zone Loading:* Zero-alloc `observations.ts` fast path (`HUD sync 60 awake` **0.616 → 0.271 ms, -56%**), memoized `loadRoster` (**9.64× faster**) + hot-combat autosave deferral, zero-alloc audio bursts (**2.93× faster**), flat `Int8Array` minimap fog, removed unused 180k-tri `buildMeshBvh`, pruned 1.38 MB unused prop GLBs & 309 KB boss GLB on Prologue/Zone 0/Outpost-04, 4-way concurrent `FilePrefetcher`, deferred IR synthesis, Title idle preloading, `ShaderKeeper` `uWorldSize` uniforms.
- **Debug Stress Benchmark Room (`Collex-3s5v.8`):** Lazy-loaded `STRESS BENCH` tab (`src/game/hud/debug/stressBenchTab.ts`) with progressive `+10` waves, `+20 BURST`, `RESET`, floating corner 4 Hz telemetry card, and sustained 60 FPS ceiling tracker.
- **Zero-slop dialogue & 5 anti-AI craft upgrades (`Collex-3s5v.9`):** Scrutinized all 13 `story/*.ink` files + TS fallback tables, fixed `#speaker:solis`, `.story-remark` silence, syllable buffer caching, and Space/click skip; shipped lived-in outpost names (`Sub-Deck Rotunda`, `Kiln Yard`, `The Glass Walk`, `White Annex`, `Sump 5`) without `//`, varied item flavors, distinct per-sector station signage, distinct instanced hub light fixtures for Outposts II–V, and editorial `Inter`/`IBM Plex Mono` HUD typography + high-contrast Outpost IV white-mode header.
- **Hosting & owner decisions resolved:** Confirmed all `GAME.md` fields and GitHub Pages URL (`https://danmarc247.github.io/collex/`) with `.github/workflows/deploy.yml`.
- **Verification:** `typecheck`, `lint` (2,674 files, 0 warnings), `architecture:check` (1,624 modules, 0 violations, 1,592 files pass `size:check`), `policy:check`, `policy:test` (53/53), `build` (`955,268 B` gzip <= `960 KB`), 719/719 unit test files, 173/173 Chromium browser suites, 110/110 Playwright E2E tests (all 5 `@visual` goldens pass), `openspec validate --all` (158/158), `spec:trace` (0 gaps), and `npm run bench` (9/9 pass).

## 25 December 2026 — Ace Collision, Anti-Stuck Physics & Progressive Field Guide

**Nothing in flight.** Archived OpenSpec change `ace-collision-and-progressive-guide` (`2026-12-25-ace-collision-and-progressive-guide`) and closed `Collex-tw1x` (`.1`–`.4`):

- **Core collision & player anti-stuck (`Collex-tw1x.1`):** Extended `resolve()` and `circleFree()` (`src/sim/systems/collide.ts`) to check Ring-2+ hex neighbors when `r > HEX_R` (fixes `1.1 m` bosses clipping into diagonal walls/pillars); added BFS `recoverToNearestWalkable()` depenetration fallback on trapped bodies and spawn (`enterLevel.ts`); wired `projectTangentialSlide` in `moveAndSlidePlayer()` so diagonal wall sliding keeps velocity and facing aligned along the wall tangent; hardened click-to-move (`clickDirection.ts`, `nav.ts`) with `walkRevision` cache invalidation, `roomyOnly` flow fields, `clearLane`, and stuck-progress clearing; synced dash-skill `Velocity`/`P.speed`/`P.stillSteps = 0` and suppressed stacked ground movement; gated player melee, radial/cone/dash skills, Mirror Clause echoes, and muzzle spawns with wall `lineOfSight` / `clampMuzzle`.
- **Enemy, boss, projectile, drop, barrier & NPC anti-stuck (`Collex-tw1x.2`):** Stopped `understudy` bosses from falling through to narrow-corridor `descend()` when `bossDirection()` terminates at a 1-cell doorway (`tactics.ts`); gated direct-seek, `flank`, `rally_pack`, and corridor patrols (`roaming.ts`) with `isLineClear`; added wall-LOS and muzzle clamping to enemy strikes (`strike.ts`), projectiles (`projectiles.ts`), props (`props.ts`), and hazard strikes (`hazardStrikes.ts`); expanded `separation.ts` grid bounds (`hexWorldBounds`) and `SEP_CELL = 2.5`; guarded `spawnDrops`, `summonAround`, Monolith Warden `raiseBarrier`, and hub crew spawns (`npcs.ts`); tuned `FINALE_ARENA.operativeHpMult: 132`.
- **Progressively expanded in-game Field Guide (`Collex-tw1x.3`, `Collex-tw1x.4`):** Added pure deterministic `src/sim/systems/guideProgress.ts`, `guide: ['KeyH']` binding (`bindings.ts`, `hudKeys.ts`, `controlsHelp.ts`), persistent `'guide'` overlay (`overlayMachine.ts`), and lazy-loaded two-column Field Guide panel (`src/game/hud/guide/{articles,panel,toast,guide.css}`) backed directly by `docs/wiki/*.md` + WebP media, with category TOC, unread dots, `"Show all entries"` toggle, Pause & Action Dock badges, `SharedAccountLedger.unlockedCodexIds` persistence, and non-modal `"NEW GUIDE ENTRY"` status pill (suppressed in `?test=1`). Lazy-loaded `vfxPreview.ts`, `testHooks.ts`, and `autoplayBot` to keep boot gzip under 960 KB.
- **Verification:** `typecheck`, `lint` (2,656 files, 0 warnings), `architecture:check` (0 cycles/violations/size issues), `policy:check`, `policy:test`, `build` + `bundleBudget`, 707/707 unit test files (0 open `specCoverage` scenarios), 175/175 Chromium browser test files, 110/110 Playwright E2E tests, `openspec validate --all` (157/157), and `spec:trace` (0 regressions) passed.

## 25 December 2026 — Whole-Codebase Unused Junk Cleanup

**Nothing in flight.** Full-repo dead-code, dead-script, dead-CSS, and unused-artifact cleanup verified and pushed on `main`:

- **Deleted 17 verified unused files:** 12 unreferenced one-off asset-fetch scripts in `scripts/`, 4 completely dead HUD CSS stylesheets (`character/styles/layout.css`, `status.css`, `slotCards.css`, `hud/styles/rarity.css` — 376 lines + their `@import`s), and 1 orphaned historical evidence JSON (`engineering/evidence/semantic-dependency-and-evidence-reconciliation.json`).
- **Removed dead CSS & TypeScript exports:** Deleted 12 dead CSS class selectors and 4 unused CSS custom-property aliases across 9 active HUD stylesheets, 2 completely dead TS exports (`HUD_FLOW_ACTIONS`, `AmbientCrewId`), and 5 unused barrel re-exports.
- **Spec coverage links:** Added `// Scenario:` links in `tests/unit/audio/storyCues.test.ts` and `tests/unit/hud/progressiveOnboardingHud.test.ts` for the 4 newly archived scenarios (`specCoverage.test.ts` at 0 open scenarios across all priorities).
- **Verified clean across the board:** 0 orphan `src/` files, 0 unused `package.json` dependencies/devDependencies, 0 unreferenced `public/assets/` or `assets-src/` files, 0 unused fonts, 0 orphaned `tests/` helpers. All verification stages passed (`typecheck`, `lint`, `architecture:check`, `policy:check`, `policy:test`, `build` + `bundleBudget`, unit, 175 browser suites, 110 E2E tests, 157 OpenSpecs, `spec:trace`).

## 25 December 2026 — Polish: Progressive Onboarding, Story Audio, Finale Parity, Hazards/Grading & Class Edge Cases

**Nothing in flight.** Archived OpenSpec change `polish-onboarding-finale-and-atmosphere` (`2026-12-25-polish-onboarding-finale-and-atmosphere`) and closed `Collex-c0zf` (`.1`–`.5`):

- **Story `#sfx:` & `#mood:` audio (`Collex-c0zf.1`):** Synthesized all 11 authored `#sfx:` diegetic foley cues in `src/engine/audio/sounds/storySfx.ts` and wired `#mood:` ambience ducking (`hush` 0.55×, `hold` 0.25×, `void` 0× + light-voice mute) through `narrator.ts`, `conversation.ts`, `storyFrame.ts`, `hubAccess.ts`, `audioMix.ts`, and `game/index.ts`.
- **Pale Sovereign finale parity (`Collex-c0zf.2`):** Annular ring windup with inner melee pocket (`2.6 m`), Phase 0 fissure pressure, 50/50 Phase 1 `['ring','fissure']` alternation, paused stock `understudy` sweeps during specials, `bossDamageMult: 1.85`, chase speed `3.4 m/s`, and `operativeHpMult: 122`. All 4 weapons pass `finaleLength.test.ts` and all 3 Lv 30 playthrough templates clear cleanly.
- **Sector IV–V floor hazards & regular-play colour grading (`Collex-c0zf.3`):** Flipped `LATE_ZONE_HAZARDS_IN_PLAY = true` and enabled restrained (`0.65`) per-tileset colour grading in regular play (`?grade=0` opt-out; neutral on `reference`, title, world map, and `?test=1` golden screenshots untouched).
- **4-stage progressive onboarding & uncluttered first Outpost/vendor UX (`Collex-c0zf.4`):** Pure `src/sim/systems/onboardingStage.ts` (Stages 0–3, `?test=1` bypass to Stage 3); hides late-game HUD/bag chrome in Prologue; stops Kroll's & Pell's first-arrival intro talks during `shiftIntro` from auto-opening Bounty/Merchant modals; suppresses unguided distant Outpost-04 nameplates during `shiftIntro`; hides empty `SELL FROM BAG` and presents a compact starter Merchant view with a calm 0-Scrip hint.
- **Class & build edge-case fixes (`Collex-c0zf.5`):** Fixed verified bugs across melee `Player` trait sync, level-up chassis perk sync, non-dodge-cancelable skill guards, out-of-energy dodge-cancel guard, weapon-swap skill cooldown/charge persistence, prologue respawn ailment cleanup, boss invulnerability/immunity ailment guards, shield absorption preserving `dealtDamage`, Optic Marksman 2-decimal execution, `Load-Bearing Line` + same-hit Shatter & blocked-shot handling, `Emergency Capacitor` cheat-death on lethal DoT, kill streak 180-step boundary, `NaN`/non-finite rating guards, locked socketed-gem protection, `foundry_smelt_reforge` no-op guard, and two-pass full-bag loadout swaps.
- **Verification:** `typecheck`, `lint` (0 warnings), `architecture:check` (0 cycles, 0 violations, 0 size issues), `policy:check`, `policy:test`, `build` + `bundleBudget`, all 703 unit test files, all 175 Chromium browser test files, all 110 Playwright E2E tests, `openspec validate --all` (157/157), and `spec:trace` (0 regressions) passed.

## 25 December 2026 — Performance Optimization & Dead Code Cleanup

**Nothing in flight.** Zero-fidelity-loss performance pass + dead-code cleanup verified and pushed on `main`:

- **Dead code deleted (-267 lines across 24 files):** Removed legacy `src/game/hud/hubShortcuts.ts` stub, 8 unused value exports (`RING`, `OUTPOST3/4_GATE_STATES`, `Outpost3/4GateStateSchema`, `ring`, `cssColor`, `RADAR`, `SECTOR1_ZONE_BOSS_NAMES` re-export), 20 unused type exports, and 32 dead legacy CSS selectors across 9 HUD stylesheets. All 157 OpenSpecs remain intact.
- **Simulation hot-path optimizations (bit-identical determinism):** Zero-allocation enemy locomotion/traction (`stepEnemyHexMoveInto`, `slowedByCoolantInto`), column-store `Tactic`/`Health`/`Projectile`/`Corpse`/`Drop`/`Enemy`/`Position` reads across `tactics.ts`, `attackTurns.ts`, `zoneTension.ts`, `enemyAuras.ts`, `loot.ts`, `death.ts`, `repair.ts`, `enemyDamage.ts`, `worldFloorHazards.ts`; memoized Sector II `EnemyStats`; dirty-flagged `initializeLiveEnemies`; zero-alloc `separation.ts` & sleeping `roomPack`/`wandering`/`asleep`; hoisted player/prop/paint lookups; skipped dormant pressure-vent raycasts.
- **Render, HUD & Web Audio optimizations (zero visual/audio regression):** Eliminated 60 Hz Hub forced layout reflows (`hubLabels.ts` `ResizeObserver` + per-plate size cache), memoized closed overlays / `rootPresentation` / `controlsHelp` / `statusChips` / `actionDock` / `floats` / `minimap`, zero-alloc `hudSync/skills.ts` & `outpostFeed.ts`, lazy `actorsView` label projection, dirty-pose `crowdDraw` matrix updates, shared level frustum across `level`/`propsView`/`stationsView`, dirty-checked GPU uploads (`fixturesView`, `glowDecals`, `lightboxes`), and epsilon-gated `setTargetAtTime` + reused `Set` in `AudioEngineCore` / `LightVoices`.
- **Measured benchmarks:** Foundry 181-awake step `0.51 → 0.44 ms` (-14%, p99 `0.97 → 0.84 ms`); Stacks 600-awake step `1.24 → 1.15 ms` (-7%); `projectileStep` 200 shots `0.174 → 0.158 ms` (-9%); `enemyStep` asleep p99 `1.92 → 1.34 ms` (-30%, max `4.57 → 1.78 ms`); `enemyStep` 30 repairers `1.20 → 1.13 ms` (-6%); HUD sync 60 awake `0.353 → 0.329 ms` (-7%, p99 `0.654 → 0.576 ms`, max `4.69 → 1.02 ms`).

## 25 December 2026 — All 157 OpenSpecs & Engineering Backlog Closed

**Nothing in flight.** Closed all 8 engineering & OpenSpec beads (`Collex-hz0g`, `Collex-42y9`, `Collex-139z`, `Collex-r6bi`, `Collex-3nkb`, `Collex-jfki`, `Collex-p15w`, `Collex-08cb`, decomposed into 29 child beads). Only owner-decision / hosting items remain open (`collex-u3d.2`, `collex-u3d.14`, `collex-u3d`).

- **OpenSpec completeness (`Collex-hz0g`):** Implemented the `finale-stage` Silence beats at steps 0 (`chimes_stutter` + music hush), 240 (`radio_ping`), 360 (`emitter_off` + light-voice/electric mute), and 480 (`water_still` + glass-flat water + hovering paint decals via `src/game/view/level/finaleHall/silenceVisuals.ts`), with Debug → REVIEW `finale-silence` and WebGL 2 browser test. All 157 specs are implemented.
- **Zero folder cycles & pure contracts (`Collex-p15w`):** `node scripts/arch-report.mjs` reports 0 folder cycles, 0 layer boundary violations, and 0 deep imports across `src/`; `CONTRACT_FILES` dropped from 44 to 17 (0 `game/hud/*` holes). Root orchestrators now live at `src/game/{boot,game,hudSync,storage}/index.ts`; pure tileset metadata lives in `src/shared/tilesets.ts`; boot/shell overlays live in `src/game/overlays/`.
- **Modularity & consolidation (`Collex-08cb`):** Unified `sectorProgress` 1–3 into a parameterized engine (-18 files, -1,028 lines), merged `hud/menu/` into `hud/menus/`, pruned `YukaEncounterCoordinator` & `animejs` blocklist (preserving OpenSpec-required `hexPath`), and folded `<50`-line clusters (-34 files in `sim`/`engine`, -30 files in `game`).
- **GPU disposal & residency (`Collex-3nkb`):** Added boot-safe `src/engine/disposalBag.ts`, `Pipeline.dispose()` + `ShaderKeeper.dispose()` wired into `game.dispose()`, adopted `DisposalBag` in buildKits/views, and closed the in-flight sector abandonment gap in `createTemplateCache` / `residency.ts`.
- **Canonical save/restore & bounds (`Collex-jfki`):** Unified `createSim`, `applySave`, and `resolveSaveDefaults` into staged `restoreSave`, preserved `weaponRack` on `Sim` and `toSave()`, and added socket-aware cross-container item ID uniqueness (`< nextId`) and Zod v4 cardinality/size bounds.
- **Policy, sim isolation & fast verify (`Collex-42y9`, `Collex-139z`, `Collex-r6bi`):** Added `tsconfig.src.json` (0 `@types/node` leaks in `src/`), 3 `@fontsource/*` adapters + CSS scan + dep completeness, dynamic depcruise HUD screens, expanded `src/sim/` isolation patterns, catalog-driven `outpostCommands`/`floorHazardState`/`bossStep`/`bossChoreography`, Vite build manifest reuse in `bundleBudget.test.ts` (8 ms), cross-platform OPA in local `verify`, 4 E2E CI shards, and deterministic replacements for hardcoded test sleeps.

## Build 114, 24 December 2026

**Nothing in flight.** Collex-urj3.11, Collex-8v99, and Collex-9l8x are closed. The 70–140 ms freeze in the first fight came from the browser compiling a paint program for the clearance bar. `src/game/boot/paintWarmup.ts` now triggers that while loading. See [measurements](docs/engineering/quality-gates.md#build-114-first-fight-24-december) and local `review/2026-12-24-performance/build114/`. If the clearance bar's CSS changes, check the trace again: `prime7.cjs` there shows whether the program is still built before the game is ready.

`Collex-8v99` (bot oscillating between stalled drops and distant enemies) is fixed in `src/sim/autoplayBot/search.ts`: once a drop stalls out (`DROP_STALL_LIMIT`), it is only picked up if it comes into immediate pickup reach. `Collex-9l8x` (first-kill step > 4 ms) is addressed in `src/sim/combatWarmup.ts` by warming 240 steps of weakened multi-wave combat and click-to-move (`moveTo`) in the disposable reference world. Public deployment still has no confirmed URL.

All parts of `npm run verify` passed on the final code: 6,201 unit tests (six skipped), 1,355 Chromium tests (50 skipped), all 110 Playwright cases and 157 specs, no trace regressions. The simulation changes matched build 113 in 1,500 compared snapshots.

Build with the same `COLLEX_E2E_PORT` that the Playwright run uses, otherwise its preview server finds no files. Run hardware timings serially.

## Release work on 23 December 2026

**Level gap, Build 153 (Collex-l1l1, change `level-gap-difficulty`)** — built, tested and approved by the owner; archived.

- Rule: from 3 levels above the character, enemies take 40, 20, 10 and 5 % of its damage, hit 1.75, 2.5, 3.5 and 5 times as hard, and pay 40, 20, 10 and 5 % of their XP. Hits that only the gap makes heavy warn for 30 steps. Values: `LEVEL_GAP` in `src/sim/tuning/progression.ts`; logic: `src/sim/systems/levelGap.ts`. Bosses and floor guards count 3 levels lower, because they stand 3 above their Zone. Ailment ticks on the player and hazards are not scaled.
- The XP share exists because Optic Marksman rose from level 20 to 23 inside Astrolabe Abyss and cleared it on seeds 7, 11 and 23. Now it stays at 20 and dies.
- Playthroughs: 15 of 15 templates do not finish a Zone 5 levels ahead, 21 of 21 finish the Zone of their level.
- Watch elites: they stand 1 to 2 above their Zone, so a character 1 or 2 levels behind already meets the gap there.

**Consolidation, 23 December, evening (session claude-lead)** — 26 finished changes are archived with the owner's approval of that day (`GAME.md`, decisions log). `first-playable-alpha` was archived without copying its rules into the main specs, because newer specs cover them. Unique leftovers of the old worktrees are in `~/.cache/collex/keep-2026-12-23`.

**24 December, morning** — Outpost stations, Sodium Lightbox heat, hit visibility, the two source moves and the reference pictures landed through `59433755`. The text reveal timing test uses a controlled clock from `e1b02297`. The owner asked to wind down helpers as they finish. The interrupted audits have stopped. Keep REVIEW jumps for accepted visual changes.

**Earlier measurements** — The nine campaign measurements (Collex-n4oy.6) finished on `e1b02297` with the route search fix. All nine cleared, with four deaths and one navigation timeout across the set. They predate the late boss changes. Results are in `~/.cache/collex/campaign/out/e1b02297-fix`. The two-Zone trial and all owner play and listening checks have sign-off. All 21 low-tier samples now pass the place survey (Collex-bbnp). With production shadows enabled, the peak is 197,562 triangles in Splintered Web. The older survey omitted shadows.

**Owner review, 24 December** — The owner signed off on Corroded Noir (Collex-4m8x), the finale (Collex-zepq), listening in Firefox and Chromium (Collex-vcp5), and both points of interest (Collex-fsdt.8). No expansion beyond the two trial Zones was requested. Collex-f6z0 and Collex-urj3.11 still need hardware WebGPU evidence. Hosting and the public URL remain open.

**Template playthroughs (Collex-y82n)** — `npm run test:playthrough` plays the 21 Debug templates through the Zone of their level: 21 of 21 clear at the first attempt (seed 7). Run it after changing gear, skills, enemies, layout or damage. `CALM_OPENING` keeps enforcers and elites 80 m away from the entrance of Corroded Noir; the owner judges it in Debug → REVIEW `calm-opening`.

**Debug quick start (Collex-ws16.1, f4bd0edf)** — DEBUG on the title permanently replaces slot 1 and starts an unequipped Vanguard at Outpost I. Tab → Sandbox offers 21 presets and 22 campaign destinations. Review links open temporary characters. See the [controls](docs/engineering/media/debug-quick-start.png). Clean export typecheck and 38 unit tests passed, plus 66 focused Chromium checks and a live occupied-slot run. The wider unit failures passed on rerun.

Work on `main`. The owner accepted 50–55 FPS on 23 December and resumed performance work on 24 December.
Report crashes and device losses separately. There is no formal release and nothing is deferred (owner, 23 December): break open Beads down and work through them.
Check live assignments with `npx bd list --status in_progress --limit 0` before using the older session notes below.
Run Playwright E2E at most once per hour across the shared checkout.

Debug is available by default outside test mode. Add a deterministic REVIEW jump for each ready open playtest and remove it when decided. Keep review characters isolated from saves and settings. See the [review guide](docs/engineering/owner-review.md).

### Test state

- 24 December, following the six gameplay decisions and performance changes. All verification stages passed in groups, including the resumed Playwright run (109 distinct cases), the 21-place survey with shadows, and both backends in the crowd probe. Windows RTX 5090 hardware results and the remaining first-combat hitches are in [quality gates](docs/engineering/quality-gates.md#windows-hardware-measurements). Collex-urj3.11 remains open.

- On 24 December 2026, `66ae50d5` passed every static check, the build, 5,752 unit tests, 1,167 Chromium tests and all 109 Playwright cases on an isolated copy. Two of these tests needed a second run: a unit test timed out under load and passed alone, and a Chromium test was corrected.
- CI runs the browser tests in their own two jobs, because the `verify` job reached its limit of 30 minutes.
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
  items.

### Next steps

1. Keep the earlier campaign results separate from measurements of the new boss timing. Hardware WebGPU and Windows checks still need the target machines.
2. Old specs and Beads were cleared on 23 December. Withdrawn as replaced by newer work: `class-arc-technician`,
   `class-corrosive-scavenger`, `class-optic-marksman`, `class-vanguard-breacher`, `rare-enemy-affix-system`,
   `arpg-campaign-and-build-depth` and `avatar-pose-view`. Their last text is in Git at `2da1e1e3`. Also withdrawn, with a
   note in the archive: `sector1-level-progression` and `gorgeous-character-sheet-and-inventory`.

### Waiting for the owner

- Look, sound and balance checks are listed in the [review guide](docs/engineering/owner-review.md). The colour grade
  per tileset is on in its REVIEW jumps and off in regular play.

### Campaign and balance evidence

Three campaigns at `4441a529` (seeds 7, 11 and 23) finished with one death and three navigation
timeouts. The wider [nine-run sample](docs/engineering/campaign-survival.md) at `b550374d` had seven finishes. The seed 7 rifle rerun cleared both Synaptic Cortex visits after Collex-3b5m. See the [equipment trials](docs/engineering/equipment-scaling.md)
before changing combat values. The owner allows skilled unarmed victories and has reserved balance approval.
The [illustrated decision list](docs/engineering/owner-review.md) records 23 responses.
The owner kept the dark reference at `a3b8f76e`. It passes the revised 35–55 guard. Recheck
with `node scripts/exposure.ts docs/engineering/media/decisions/reference-hero.png`.
Sector IV and V floor hazards remain opt-in for review.

## 1. Sender, Receiver, Trigger

| | |
|---|---|
| **Sender** | Claude session in T3 Code |
| **Receiver** | Any agent that opens the Collex workspace next |
| **Written** | 26 December 2026, 17:40 CET |
| **Code state** | Build 115 on `main` |
| **Active work** | `npx bd list --status in_progress --limit 0` |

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

## 3. In flight: sessions and file areas

1 January 2027: Collex-9lsq architecture review (read only), Collex-xf01 unused code and assets, Collex-9ql9 compile warnings. Lead owns loading overlays and texture exports.

The lead session and its helpers share this checkout on `main`; the first part of this file names the
helpers and their areas. Read the live claims with `npx bd list --status in_progress --limit 0`. If this
file and Beads disagree, Beads is right: fix this file in the same commit.

30 December 2026: the lead session `claude-lead` implements the whole roadmap (owner's order). First wave, one worker each:

| Work | Change | File area |
|---|---|---|
| Starter combination, shock finisher | `tactical-combat` 1.1, 1.2, 2.1 | `src/sim/systems/skills`, `ailmentCombos`, `chassisSkillGrants.ts` |
| Stagger, danger contrast, precision dodge | `tactical-combat` 1.3, 1.4, 2.3 | `src/sim/systems/enemies`, `combat/enemyState.ts`, `player.ts`, telegraph views, hit sounds |
| Tier roles and compressed table | `rarity-roles` 1.1 to 1.3, 2.1 | `src/sim/items`, item card and comparison |
| Four relic effects | `signature-tradeoffs` | `src/sim/systems/relics`, `signatureRelics.data.ts`, `flavor.ts` |
| Replay board and contracts | `scaled-route-board` | `src/sim/systems/replayContracts`, gate panels, `zoneRuns.ts`, points of interest |
| Chassis trials | `proving-bay-trials` | `src/sim/systems/provingBay`, proving views |
| Outpost repairs | `outpost-restoration` | `src/sim/systems/outpostRepairs`, `hubLandmarks` |
| Relay partners | `relay-partners` | `src/sim/systems/relayPartners` |
| Rogue inspectors | `rogue-inspectors` | `src/sim/systems/rogueInspectors` |

The bench preview shipped. The Stacks routes were withdrawn on 31 December. On 1 January 2027 the owner retired the early skill picker (Collex-ttzh) to keep the gradual introduction of builds.

## 4. Worth knowing

- Heavy test runs share `flock .git/collex-verify.lock`. Jobs that measure time need a quiet machine.
- `/tmp` is a 16 GB memory disk. Put exports, builds and pictures in `~/.cache/collex/<name>/`.
- New files in `src/` have at most 500 lines, and larger stored files may not grow (`npm run size:check`).
- `node scripts/spec-beads-bridge.ts reconcile <change>` writes `tasks.md` unless `--dry-run` is given, and unticks tasks
  whose beads are open. `--preserve-checked` keeps the ticks.
- Ports: 5173 is `npm run dev`; 4173 is `vite preview` for `npm run e2e`, so leave no server running there; 4174 is the
  stable copy from `scripts/build-stable.sh`.
- The player guide is `docs/wiki/index.md`; `npm run wiki:check` validates it. The expected level per Zone is in the
  [zone table](docs/engineering/campaign-zone-level-table.md).
- The idea bank `docs/engineering/arpg-inspiration-idea-bank.md` is brainstorming only; nothing in it is planned.
