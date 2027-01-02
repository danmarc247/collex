# Design: Hub Visibility, NPC Approach, Smooth Loader & Full Input Parity

## Key Decisions

1. **Hub light walls stay view-only (`src/game/view/level/stations/lightWall.ts`)**
   - Modifying `src/sim/level/hubs/*.ts` would invalidate `tests/golden/levels.json`. Instead, add `outerNorthRun(level, room)` scanning upward from `room.y - 1` across the northernmost bulge of Hub 5's rotunda (row 7), verifying `minRun`, `clearBehind`, and `1.0 m` floor clearance.
   - Hub sorting strictly prefers `inSight` (`north` before `west`), then closest distance to `level.start`, then largest `floorCells`, then room order. Hub 1 and Hub 3 remain unchanged (`Room 1 north`); Hub 2 selects `Room 2 north`, Hub 4 selects `Room 1 north`, Hub 5 selects `Room 0 north`.

2. **Shared operator standing offset (`src/shared/operatorStand.ts`)**
   - `src/sim` cannot import from `src/game/view`. Placing `OPERATOR_STAND_OFFSET` and `operatorStandWorld` in `src/shared/operatorStand.ts` keeps `nearStation.ts` (all hubs `0..4`) and `stationModels.ts` synchronized without breaking layer boundaries.
   - `clickOrders.ts` keeps `STATION_REACH` (`3.2 / 3.1 m`) for desks/non-NPC stations and uses `NPC_TALK_REACH` (`2.35 / 2.15 m`) when `station.talk === true`, refreshing live `hubCrew` positions via `resolve()`. Returning explicit `false` from `useStation()` continues walking closer down to `1.1 m`.

3. **Uninterrupted worker animation (`src/game/overlays/loadingCircle/`)**
   - Removing `if (look.holdAtFull) return;` in `run.ts` keeps the orbital canvas animating smoothly through `digits.finish()` and reveal while `'full'` still emits exactly once.
   - Lowering `SLOWEST_TICK_MS` to `16 ms`, capping `MAX_PIXELS_ACROSS` to `1280` (with DPR capped at `1`), precomputing stroke colors in `paint.ts`, handling worker `error`, and yielding macrotasks between warmup/rebuild phases eliminates visible hangs.

4. **Unified UI navigation (`src/game/hud/uiNav.ts`) & file-size discipline**
   - Several core files sit near the 500-line limit (`hud/index.ts` 500, `engine/input.ts` 495, `minimap/overlay.ts` 481). Keep new navigation logic in `src/game/hud/uiNav.ts` and `src/game/hud/minimap/overlayPad.ts`.
   - `uiNav` handles priority modal targeting (`dialog.save-notice[open]`), registered per-panel handlers (Inventory inspector jump, Controls confirm prompt, Tactical Map pan/pin/travel), `<input type="range">` stepping, `<select>` cycling, `[role="tab"]` / `LB`/`RB` switching, 2D spatial focus (with DOM wrap fallback for stub DOMs), and Right Stick scrolling.
   - `bindDialogKeyboard` honors `e.defaultPrevented` and leaves `SELECT`, `TEXTAREA`, text/range/number `INPUT`, `[contenteditable]`, and `scrollByKeys` regions untouched.

5. **Safe architectural fixes**
   - Fix `reviewsEntrance.ts` to import `TilesetId` from `../../shared/tilesets`, breaking the `game -> game/contracts -> game/view -> game` cycle.
   - Wire `disposeKtx2Loader()` in `boot/index.ts`, `image.close()` in `bossMaps.ts`, GLTF scene cleanup in `heroFile.ts`, `flow.dispose()` in `flow.ts` + `game/index.ts`, `sectorStepHandlers.clear()` in `content/registry.ts`, and `src/shared/` + `shared-no-outer` in `engineering/policies/architecture.rego`.

## Trade-offs

- Capping loading circle canvas at `1280 px` slightly softens hairlines on HiDPI screens in exchange for >2.25× lower software rasterization/transfer latency during shader compilation.
- Keeping `Tab` free for standard focus traversal inside Tactical Map (unless existing tests require `Tab` for overlay mode) prevents trapping keyboard-only users on `liveCanvas`; `KeyO` and the mode button remain available.
