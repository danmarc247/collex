# Verification: Animated Mesh Lines & Boss Telegraph FX

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sweeping cleave arcs render without raw GLSL | `tests/unit/fx/bossTelegraphs.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8ce9d8e7 — One active 1/60 s step changed TSL uniforms on Line2NodeMaterial while keeping the same nodes, material version and geometry attributes. Chromium rendered cleaves on five backgrounds. |
| Concentric halo charge rings resize and dispose cleanly | `tests/browser/bossLineContrast.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8ce9d8e7 — Chromium resized three live rings from 640×640 to 480×270 and checked geometry count and attribute bytes returned to baseline with one disposal per geometry and material. |

## Rendered evidence · 23 December 2026

[Sweeping cleave](../../../docs/engineering/media/decisions/cleave_sweep.png) · [Halo charge](../../../docs/engineering/media/decisions/halo_charge.png)

These are the WebGL 2 contrast fixtures on the dark floor at light factor 1.6. The suite also measures three paint colours and the white floor, each at two light levels. Reproduce with `VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- bossLineContrast`.
