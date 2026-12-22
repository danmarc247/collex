# Verification: Animated Mesh Lines & Boss Telegraph FX

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sweeping cleave arcs render without raw GLSL | `tests/unit/fx/bossTelegraphs.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8ce9d8e7 — One active 1/60 s step changed TSL uniforms on Line2NodeMaterial while keeping the same nodes, material version and geometry attributes. Chromium rendered cleaves on five backgrounds. |
| Concentric halo charge rings resize and dispose cleanly | `tests/browser/bossLineContrast.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8ce9d8e7 — Chromium resized three live rings from 640×640 to 480×270 and checked geometry count and attribute bytes returned to baseline with one disposal per geometry and material. |
