# Verification Traceability: Combat Feel, Hitstop, and Telegraphs

Planned test targets:
- Unit suite: `combatFeel.test.ts` (hitstop freeze, input buffering, dodge cancels)
- Browser suite: `combatFeel.browser.test.ts` (camera kick, mesh telegraphs, reduced motion)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Heavy weapon hit triggers deterministic hitstop freeze | Planned unit test (combatFeel) | TBD | Pending implementation |
| Melee strike applies directional camera displacement | Planned browser test (combatFeel) | TBD | Pending implementation |
| Buffered input executes immediately upon recovery end | Planned unit test (combatFeel) | TBD | Pending implementation |
| Boss windup renders animated attack cone telegraph | Planned browser test (combatFeel) | TBD | Pending implementation |
| Reduced motion mode disables camera kick and pulse animation | Planned browser test (combatFeel) | TBD | Pending implementation |
