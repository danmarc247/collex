# Proposal: Hub Telescreen Visibility, NPC Talk Approach, Smooth Loading Circle, Full-Game Input Parity & Architecture Fixes

## Why

1. **Outpost telescreens / light walls**: Outpost V (`hub_collapse`) currently places its single light wall on Room 2's opposing `south` wall facing away from the resting camera, while Outposts II and IV place theirs on distant far-west walls. Every hub's telescreen should sit on a camera-facing `north` wall visible from normal play.
2. **NPC approach & talk icon mismatch**: Clicking a station operator in Outposts II–V stops short because `nearStation` only tracks operator anchors at `depth === 0`, while `clickOrders` stops `3.1 m` away and `talkKey` can appear from the desk side instead of the speaker.
3. **Loading circle pauses before 100%**: `runCircle` exits its loop on `holdAtFull` once `progress.full` fires, runs a `34 ms` fallback timer at up to `1920 px` resolution with per-frame `rgba(...)` churn, and never recovers on worker error.
4. **Incomplete 3-way input parity**: Multiple softlocks and dead-ends block Keyboard-only (`WASD` + `J`/`U`) and Gamepad across gameplay (mouse aim hijack, unbindable zoom, missing `guide` pad toggle, terminal softlock, exit priority over loot) and overlays (Settings sliders/selects, Controls double-polling, Inventory `focus -> inspect()` trap, Tactical Map `Tab` trap & gamepad pan/pin, Field Guide focus loss & article scroll, Collapse prompt, Save Notice, Title sub-views, Conversation initial focus, Pause recent-lines scroll & Skip Prologue).
5. **Architecture & dependency hygiene**: Fresh audit (`52b1aa994`) found a `game -> game/contracts -> game/view -> game` folder cycle, missing `disposeKtx2Loader()` / `ImageBitmap.close()` / `heroFile` GLTF dispose / `flow.dispose()` / `sectorStepHandlers.clear()`, missing `src/shared/` classification in OPA `architecture.rego`, and stale version pins in skills and `ARCHITECTURE.md`.

## What Changes

- **View-only hub light wall placement** (`landmark-light-walls`): Never pick `south`/`east` walls in hubs; prefer central `north` runs visible from normal outpost navigation, including Hub 5's northern outer perimeter wall via `outerNorthRun` without altering level hashes.
- **NPC talk reach & speaker anchors**: Share `OPERATOR_STAND_OFFSET` across sim and view (`src/shared/operatorStand.ts`), check both desk and operator distance across all 5 hubs, tighten conversational click-arrive reach to `2.15 m` (tracking live roaming crew), and gate `talkKey` by distance to the speaker.
- **Smooth loading circle**: Continue animating smoothly through `holdAtFull`, `finish()`, and reveal until `stop`, lower fallback tick to `16 ms`, cap canvas to `1280 px`, recover on worker error, reduce `rgba` allocations, and yield macrotasks between heavy warmup/rebuild steps.
- **Unified 3-way input parity**: Expand `MenuAction` + non-standard gamepad support, add `src/game/hud/uiNav.ts` (2D spatial focus, slider/select/tab/scroll/panel handlers), fix `bindDialogKeyboard` form/scroll guards, eliminate all gameplay and 16-screen dead-ends, and add automated unit + Chromium parity tests.
- **Safe architecture fixes & dependency maintenance**: Refresh `ARCHITECTURE.md` and skill pins, add `docs/engineering/architecture-audit-2027-01-01.md`, fix `reviewsEntrance.ts`, `boot/index.ts`, `bossMaps.ts`, `heroFile.ts`, `flow.ts`, `content/registry.ts`, and `engineering/policies/architecture.rego`.

## Capabilities

- `landmark-light-walls`
- `loading-circle`
- `input-bindings`
- `accessibility-hud`

## Impact

- Purely additive/bugfix on `main`, zero level hash changes (`tests/golden/levels.json` untouched), `tests/golden/scene-hub.webp` preserved (Hub 1 stays Room 1 `north`).
- Out of scope (tracked as open follow-up Beads): `vite.config.ts` `$initial` chunking + lazy `reviews`, `.kit?raw` async asset extraction, consolidating 10 `GLTFLoader` instances, splitting `src/sim/systems/index.ts`, and Sector-Pack preload architecture.
