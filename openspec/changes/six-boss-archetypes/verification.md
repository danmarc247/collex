# Verification Traceability (`six-boss-archetypes`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| All six archetypes represented in ecology registry | tests/unit/actors/bossArchetypes.test.ts, tests/unit/actors/bossModels.test.ts | Collex-3bx | vitest unit pass (suite passed 2026-12-22) |
| Boss character geometry and draw-call budget | tests/browser/bossArchetypes.browser.test.ts | Collex-19u.3.3 | vitest Chromium pass, WebGL 2 (2026-12-23): all six models in the live figure view, at most 8,000 triangles each, GPU memory equal after repeated spawns, geometry and materials disposed |
| Deterministic End Boss telegraph sequence | tests/unit/sim/bossChoreography.test.ts | Collex-3bx | vitest unit pass (suite passed 2026-12-22) |
| Ground lightning fissure and lance telegraph readability | tests/browser/bossArchetypes.browser.test.ts, tests/unit/fx/bossTelegraphs.test.ts | Collex-19u.3.4 | vitest Chromium pass, WebGL 2 (2026-12-23): marks lie on the attack path and change the picture before damage. Lance: Pale Sovereign in the finale. Fissure: Zone boss of `cyanotype_vault`, because the live Pale Sovereign has no fissure attack |
| Finale landmark presence and daylight scatter | tests/browser/levelView.browser.test.ts | Collex-3bx | vitest browser pass (suite passed 2026-12-22) |
| Terminology audit on boss specs and strings | tests/unit/actors/bossArchetypes.test.ts | Collex-19u.1.3 | vitest unit pass (2026-12-23): names of the ecology, the Gallery roster and the boss bar hold no theatrical word. Not covered: the dialogue in `story/act3.ink` and `story/outpost3.ink` still names the Ultraviolet Choreographer |

## Additional checks outside the current scenarios

- Owner visual sign-off on boss archetypes and Finale chamber — Manual WebGPU & ?forceWebGL=1 fixed-camera gallery review — Collex-3bx — Owner approved the visual design on 2026-12-22 (Collex-qy1a). Backend capture checks remain separate.
