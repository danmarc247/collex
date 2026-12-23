# Verification Traceability: sector3-hub-and-gallery-zones

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Bloom gallery zone loads with refractive flora traits | `tests/unit/sim/sector3Live.test.ts` and `tests/unit/level/keyLight.test.ts` | Collex-or6m | PASS 2026-12-23. Flora obstacles, key, rim, ambient and fog palette, including restoration on exit. |
| Triptych monolith light wall blocks path until synchronized | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | vitest pass, `npm run verify` 2026-12-21 |
| Polarized prism laser deals deterministic damage on intersection | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | vitest pass, `npm run verify` 2026-12-21 |
| Hub gallery initializes with safe zones and portal anchors | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | vitest pass, `npm run verify` 2026-12-21 |

## Deployed floors

[Outpost III](../../../../docs/engineering/media/decisions/gallery-hub.png) is from the WebGL 2 Playwright run at `614720f0`. The three seed 7 floor captures use the real Sector III deploy path with travel locks bypassed in the fixture. They show the arrival positions after ten simulation steps.

[Gallery](../../../../docs/engineering/media/decisions/bloom_gallery.png) · [Monolith](../../../../docs/engineering/media/decisions/triptych_monolith.png) · [Prism](../../../../docs/engineering/media/decisions/polarized_prism.png)

`tests/browser/sector3.browser.test.ts` checks the mirror PBR settings, crystal materials, instanced beams, gate, flora and terminals. `tests/browser/sector3Live.browser.test.ts` verifies that deployment binds the live meshes to the correct Zone. These automated checks use WebGL 2. They do not measure native WebGPU reflections or particle quality.

To reproduce the floor captures, run `VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- sceneReview -t 'deployed'`.

## Integrated verification on 23 December 2026

The verification stages ran across two builds. At `a3b8f76e`, all 104
Playwright checks passed. The recap keyboard check was unreliable in
the Chromium suite and was corrected in `d6022bb0`. At `e56e7603`,
5,133 unit and 917 Chromium tests passed. Five unit and six browser
checks were skipped and one unit case remains marked todo. Type checking,
lint, architecture checks, production build and all 187 strict OpenSpec
validations passed. Trace checks reported no new regressions.
