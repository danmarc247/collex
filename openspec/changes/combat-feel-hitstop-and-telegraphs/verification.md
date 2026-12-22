# Verification Traceability: Combat Feel, Hitstop, and Telegraphs

Planned test targets:
- Unit suite: `combatFeel.test.ts` (hitstop freeze, input buffering, dodge cancels)
- Browser suite: `combatFeel.browser.test.ts` (camera kick, mesh telegraphs, reduced motion)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy weapon hit triggers deterministic hitstop freeze | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Melee strike applies directional camera displacement | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Buffered input executes immediately upon recovery end | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Boss windup renders animated attack cone telegraph | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
| Reduced motion mode disables camera kick and pulse animation | Planned check in `tests/unit/engine/combatFeel.test.ts` | Collex-lmux | Pending implementation |
