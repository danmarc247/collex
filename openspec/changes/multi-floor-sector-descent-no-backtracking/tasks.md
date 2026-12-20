# Tasks: Multi-Floor Sector Zone Descent & No-Backtracking Architecture

## 1. Pure Simulation & Floor State Machine

- [ ] 1.1 Implement deterministic multi-floor Sector Zone initialization (3–5 floors, shared tileset, derived floor seeds) in `src/sim/systems/sectorFloorDescent.ts`
- [ ] 1.2 Implement One-Way Forward Descent Gate opening and permanent floor sealing (no backtracking) in `src/sim/systems/sectorFloorDescent.ts`
- [ ] 1.3 Implement escalating floor pacing, `>= 10 m` entry safe buffer, and `<= 2` scout caps across floors `1..N`
- [ ] 1.4 Implement final floor `N` 120-step boss summoning and extraction gate unlock integration with `sectorClearance.ts`

## 2. Presentation, VFX & Verification

- [ ] 2.1 Wire orbital glitch transition variants (CW/CCW alternating per floor) and register `floor_descent_transition` in `src/engine/vfxRegistry.ts`
- [ ] 2.2 Wire multi-floor descent indicator (`FLOOR k/N`, `DESCENT GATE OPEN — NO BACKTRACK`, `FINAL FLOOR N/N — BOSS DECK`) into `src/game/hud/sectorClearanceHud.ts`
- [ ] 2.3 Verify strict determinism, `sim-purity.test.ts`, and `npm run verify` with visual evidence
