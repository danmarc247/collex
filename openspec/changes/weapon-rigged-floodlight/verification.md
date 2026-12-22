# Verification Traceability: weapon-rigged-floodlight

Planned test targets:
- Unit suite: `riggedFloodlight.test.ts` (sim stats, strobe cone, splatter radius, tier behaviors)
- Browser suite: `riggedFloodlight.browser.test.ts` (directional light beam, WebGPU/WebGL 2)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Strobe cone staggers enemies and reduces accuracy | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Paint splatter radius is increased by thirty percent | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Dynamic directional beam casts light matching weapon aiming | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
| Tier 5 and 6 floodlights activate unique high-tier illumination | Planned check in `tests/unit/rulebook/weapons.test.ts` | Collex-lmux | Pending implementation |
