# Verification Traceability: Combat Feel, Hitstop, and Telegraphs

Planned test targets:
- Unit suite: `combatFeel.test.ts` (hitstop freeze, input buffering, dodge cancels)
- Browser suite: `combatFeel.browser.test.ts` (camera kick, mesh telegraphs, reduced motion)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy weapon hit triggers deterministic hitstop freeze | `tests/unit/game/loop.test.ts`, `tests/unit/game/screenFeedback.test.ts` | Collex-lmux | PASS 2026-12-22 at 1952c81a — The approved critical-hit event rendered two 60 Hz frames with no simulation call, then resumed with one fixed step and no accumulated pause. |
| Melee strike applies directional camera displacement | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Buffered input executes immediately upon recovery end | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Boss windup renders animated attack cone telegraph | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Reduced motion mode disables camera kick and pulse animation | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
