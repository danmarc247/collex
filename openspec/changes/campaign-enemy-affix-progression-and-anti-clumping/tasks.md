## 1. Core Affix Pool & Simulation Module
- [ ] 1.1 Create `src/sim/systems/enemyAffixes.ts` defining `ENEMY_AFFIX_POOL` with 12 hard-sci-fi affixes.
- [ ] 1.2 Implement pure deterministic affix assignment functions adhering to level schedules and boss exemptions.

## 2. Spatial Anti-Clumping Guard
- [ ] 2.1 Implement spatial filtering and separation rules (>= 8.0 m for common, <= 2 per 10.0 m neighborhood prioritizing rare).
- [ ] 2.2 Add unit tests in Node verifying spatial constraints and affix uniqueness.

## 3. Nameplate Telemetry & Integration
- [ ] 3.1 Implement compact affix string formatting for overlay nameplates.
- [ ] 3.2 Verify all simulation code contains zero Three.js, DOM, or Math.random references.
