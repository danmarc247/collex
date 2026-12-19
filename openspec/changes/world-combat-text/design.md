## Approach

Use pooled `THREE.Sprite` billboards backed by `SpriteNodeMaterial` and pre-allocated `512×128` `CanvasTexture` surfaces in `src/game/view/fx/worldText.ts`, avoiding legacy `ShaderMaterial` / `onBeforeCompile` and avoiding runtime texture allocation. Styling follows `DESIGN.md` tokens (`Inter` bold for numbers, `IBM Plex Mono` bold inside `#000000` redaction backing bars for events, `TIER_COLORS` for Tier 3–6 drops) and `MOOD.md` (`ref-30.jpg` clinical redaction tags).

## Applicable Skills and Rules

- `threejs-webgpu-tsl`: `SpriteNodeMaterial` + `three/webgpu` imports only (`AGENTS.md` Rule 1–2).
- `performance-budgets`: Fixed pool (`18` low / `36` mid–high) ensures zero GC churn and zero extra draw calls when idle (`sprite.visible = false`).
- `ui-input-accessibility` & `game-systems`: Settings state in `src/game/storage.ts` and `src/game/hud/settings.ts` flows one-way from HUD/game context into `ViewContext.combatText`.

## Modules Touched

- `src/game/view/fx/worldText.ts`: `WorldTextLayer` pool, `drawTextToCanvas`, `spawn`, `spawnLootDrop`, `update`, `clear`, `dispose`.
- `src/game/view/fx/index.ts`: Subscribes to `hit`, `death`, `explosion`, `static`, `drop`, `exitOpen`, `level` events and drives `worldText.update(time)`.
- `src/game/storage.ts`, `src/game/hud/state.ts`, `src/game/hud/settings.ts`, `src/game/hud/strings.ts`, `src/game/hud/floats.ts`, `src/game/game.ts`, `src/game/view/types.ts`, `src/game/view/actors/index.ts`: `combatText` persisted toggle propagation.

## Trade-offs

- **CanvasTexture per slot vs glyph atlas:** A `512×128` canvas per pooled slot (36 max) uses modest VRAM (~9 MB uncompressed) while supporting crisp dynamic strings, redaction boxes, left accent bars, and arbitrary rarity colors without complex SDF atlas tooling.
- **No `src/sim` changes:** All callouts react strictly to existing `SimEvent` payloads (`AGENTS.md` Rule 3 & 5).
