# Design: Autoplay Bot Chunk Split & Multi-Sector Playthrough Coverage

- `src/game/hud/debug/autoplayBridge.ts` holds only pure string constants & event payload types (`AUTOPLAY_TOGGLE_EVENT`, `AUTOPLAY_QUERY_EVENT`, `AUTOPLAY_STATE_EVENT`, `AutoplayTelemetrySnapshot`).
- `src/game/game.ts` and `src/game/hud/debugAtlas.ts` import only `autoplayBridge.ts` statically; `debugAtlas.ts` dynamically imports `autoplayTab.ts` on tab click, eliminating the Rolldown `[INEFFECTIVE_DYNAMIC_IMPORT]` warning.
- `autoplayBot.ts` penalizes active hazard tiles during BFS pathing and triggers reactive dodge when a boss telegraph overlaps player radius.
