# Verification Traceability: class-vanguard-breacher

Planned test targets (created when implementation begins — see `tasks.md` 1.3, 1.5, 1.8):
- Unit suite: `vanguardSim.test.ts` (stat initialization, armor scaling, determinism)
- Unit suite: `vanguardSlam.test.ts` (energy cost, cooldown, enemy stagger)
- Browser suite: `vanguardRig.browser.test.ts` (shoulder geometry, visor trim, WebGL 2 fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Vanguard Breacher initializes with heavy plating stats | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Ground-slam consumes energy and staggers nearby enemies | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Hero mesh renders Vanguard shoulder plates and visor trim | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
