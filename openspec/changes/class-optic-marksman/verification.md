# Verification Traceability: class-optic-marksman

Planned test targets (created when implementation begins — see `tasks.md` 1.6–1.9):
- Unit suite: `opticMarksman.test.ts` (still-crit ramp, piercing thermal optics, dodge-cancel reload, weakpoint scaling, determinism)
- Browser suite: `opticMarksman.browser.test.ts` (thermal optics overlay, HUD stability meter, WebGL 2 fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Stationary charge accumulates crit ramp | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Movement resets stability ramp | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Thermal shot pierces multiple targets | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Dodge input cancels reload recovery | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Weakpoint hit scales critical damage | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |

## Additional checks outside the current scenarios

- Thermal optics overlay renders correctly — Planned browser test (opticMarksman) — TBD — Pending implementation
- HUD displays stability meter — Planned browser test (opticMarksman) — TBD — Pending implementation
- WebGL 2 fallback renders optics cleanly — Planned browser test (opticMarksman) — TBD — Pending implementation
