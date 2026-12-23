# Verification Traceability: Combat Feel, Hitstop, and Telegraphs

Planned test targets:
- Unit suite: `combatFeel.test.ts` (hitstop freeze, input buffering, dodge cancels)
- Browser suite: `combatFeel.browser.test.ts` (camera kick, mesh telegraphs, reduced motion)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy weapon hit triggers deterministic hitstop freeze | `tests/unit/game/loop.test.ts`, `tests/unit/game/screenFeedback.test.ts` | Collex-lmux | PASS 2026-12-22 at 1952c81a — The approved critical-hit event rendered two 60 Hz frames with no simulation call, then resumed with one fixed step and no accumulated pause. |
| Melee strike applies directional camera displacement | No live check yet. Former check `combatFeel.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Buffered input executes immediately upon recovery end | `tests/unit/sim/swingInput.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Halberd follow-ups tapped 4, 6 and 8 steps before recovery ends start on the first allowed step. A tap 12 steps early still counts and 13 does not. |
| Boss windup renders animated attack cone telegraph | No live check yet. Former check `combatFeel.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Reduced motion mode disables camera kick and pulse animation | No live check yet. Former check `combatFeel.test.ts` preserved in Git at `f4c390ab` | Collex-lmux | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
