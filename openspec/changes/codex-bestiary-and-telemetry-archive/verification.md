# Verification Traceability: codex-bestiary-and-telemetry-archive

Planned test targets (created when implementation begins — see `tasks.md` 7–9):
- Unit suite: `codex.test.ts` (bestiary kill counts, weapon codex unlocks, lore archive state, persistence)
- Browser suite: `codexOverlay.browser.test.ts` (editorial HUD UI rendering >=12px text, test hooks, WebGL 2 fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Recording enemy kills updates bestiary counter | `tests/unit/sim/codexArchive.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — increments bestiary counter deterministically when recording enemy kills (spec scenario: scout-drone) |
| Picking up a weapon unlocks its codex entry | `tests/unit/sim/codexArchive.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — marks weapons as discovered and unlocks lore upon first pickup (spec scenario: pulse-rifle) |
| Collecting a lore log updates archive state | `tests/unit/sim/codexArchive.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — unlocks sector logs on collection and gates transcripts until discovered (spec scenario: log-sector-01) |
| Unlocks persist across reload via storage | `tests/unit/sim/codexArchive.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — round-trips unlocks identically through JSON serialization and storage cycles |
