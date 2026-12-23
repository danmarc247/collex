# Verification Traceability: codex-bestiary-and-telemetry-archive

Planned test targets (created when implementation begins — see `tasks.md` 7–9):
- Unit suite: `codex.test.ts` (bestiary kill counts, weapon codex unlocks, lore archive state, persistence)
- Browser suite: `codexOverlay.browser.test.ts` (editorial HUD UI rendering >=12px text, test hooks, WebGL 2 fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Recording enemy kills updates bestiary counter | No live check yet. Former check `codexArchive.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Picking up a weapon unlocks its codex entry | No live check yet. Former check `codexArchive.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Collecting a lore log updates archive state | No live check yet. Former check `codexArchive.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Unlocks persist across reload via storage | No live check yet. Former check `codexArchive.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
