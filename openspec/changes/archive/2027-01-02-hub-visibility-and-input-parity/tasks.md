# Tasks: Hub Visibility, NPC Approach, Smooth Loader, Full Input Parity & Architecture Fixes

## 1. OpenSpec & Beads
- [x] 1.1 Create `hub-visibility-and-input-parity` proposal, design, spec deltas, and tasks
- [x] 1.2 Validate OpenSpec change and decompose into Beads + create follow-up audit Beads

## 2. Hub Telescreens & NPC Approach (Worker A)
- [x] 2.1 Update `src/game/view/level/stations/lightWall.ts` so all 5 hubs place one camera-facing `north` wall (including `outerNorthRun` for Hub 5) without changing level hashes
- [x] 2.2 Add `src/shared/operatorStand.ts`, wire `stationModels.ts` and `nearStation.ts` across all hubs `0..4`, update `operatorTarget.ts`, `clickOrders.ts`, and `hubLabels.ts`
- [x] 2.3 Add/update unit & browser tests in `lightWalls.test.ts`, `lightWalls.browser.test.ts`, `operatorClick.test.ts`, `clickOrders.test.ts`, `operatorClick.browser.test.ts`

## 3. Smooth Loading Screen (Worker B)
- [x] 3.1 Keep `run.ts` animating continuously through `holdAtFull`/`finish()` at `16 ms` fallback tick; cap canvas to `1280 px` and add worker error recovery in `loadingCircle/index.ts`; reduce `rgba` churn in `paint.ts`
- [x] 3.2 Smooth boot percentage readout in `introLoader.ts` and yield macrotasks between warmup/rebuild steps in `placeDownloads.ts` and `levelViews.ts`
- [x] 3.3 Add unit & browser tests verifying continuous animation through `holdAtFull` and `finish()`

## 4. Full-Game 3-Way Input Parity (Worker C)
- [x] 4.1 Expand `MenuAction` + non-standard gamepad support in `src/engine/menuPad.ts` and window-wide `Mouse3/4`, `L3` zoom cycle, and `[`/`]` zoom in `src/engine/input.ts`
- [x] 4.2 Add `src/game/hud/uiNav.ts`, update `menus/keyboard.ts`, and guard `bindDialogKeyboard` in `src/game/hud/dialog.ts`
- [x] 4.3 Fix gameplay gaps in `playerInput.ts`, `loop.ts`, `worldTerminal.ts`, `sim/step.ts`, and `controlsHelp.ts`
- [x] 4.4 Fix dead-ends across Controls, Inventory (bag/doll/inspector/tabs/rig orbit), Tactical Map (`overlayPad.ts`), World Atlas, Field Guide, Conversation, Title sub-views, Pause (`SKIP PROLOGUE`, `recentLines`, `Start` resume), Collapse prompt, Save Notice, Stash, Skill Loadout, Calibration Bench, Hub Bounty Dossier, and Telemetry Wall
- [x] 4.5 Add `menuPad.test.ts`, `uiNav.test.ts`, and `inputParity.browser.test.ts` with all `// Scenario:` comments

## 5. Dependency Maintenance & Safe Architecture Fixes (Worker D)
- [x] 5.1 Verify `npm outdated`, Nx outdated, and `security:check`; update stale skill version pins and refresh `ARCHITECTURE.md` + `docs/engineering/architecture-audit-2027-01-01.md`
- [x] 5.2 Fix `reviewsEntrance.ts`, `boot/index.ts`, `bossMaps.ts`, `heroFile.ts`, `contracts/flow.ts`, `flow.ts`, `content/registry.ts`, and `engineering/policies/architecture.rego` (+ test)

## 6. Integration, Visual Verification & Final Gate (Lead)
- [x] 6.1 Integrate `src/game/game/index.ts` and `src/game/hud/index.ts` (staying <= 500 lines)
- [x] 6.2 Capture and visually inspect screenshots of all 5 hubs' light walls / telescreens
- [x] 6.3 Run `flock ... npm run verify`, `npm run spec:coverage`, `npm run security:check`, and `npm run health`
- [x] 6.4 Archive OpenSpec change, close completed Beads, update `AGENT_HANDOFF.md`, commit on `main`, push git and Dolt
