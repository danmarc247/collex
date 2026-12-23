# Wall visibility review

Keep the current outline mode for playtesting. In the Forge it preserves the attack path, the player and nearby enemies while leaving the wall in place. The attack ring in White Void looks faint and needs a contrast check. The owner still has the final visual decision.

## Visual comparison

These 1280 × 720 WebGL 2 captures come from the 22 December trial at `9dc0ef1a`, seed 7, high quality. The fixture placed the player behind a wall and hid most HUD elements. They predate the change to drone silhouettes in `1f5108ce`. The two cut modes produced byte-identical frames at the covered positions in the Forge and White Void, so each pair links to one image.

| Scene | Solid | Outline | Cut | Cut while covered |
|---|---|---|---|---|
| Corroded Noir | [Solid](media/walls/noir-solid.png) | [Outline](media/walls/noir-outline.png) | [Cut](media/walls/noir-cut.png) | [Conditional](media/walls/noir-cut-hidden.png) |
| Ferrofluid Forge | [Solid](media/walls/forge-solid.png) | [Outline](media/walls/forge-outline.png) | [Cut](media/walls/forge-cut.png) | [Conditional](media/walls/forge-cut.png) |
| White Void | [Solid](media/walls/white-solid.png) | [Outline](media/walls/white-outline.png) | [Cut](media/walls/white-cut.png) | [Conditional](media/walls/white-cut.png) |

![The player, an attack line and nearby enemies remain visible behind a large wall in the Forge](media/walls/forge-outline.png)

Select a mode with `?walls=solid`, `?walls=outline`, `?walls=cut` or `?walls=cut-hidden`. A live switch in the debug panel takes effect on the next frame.

## Cost on 23 December 2026

The [fight fixture](../../tests/browser/fightDraws.browser.test.ts) on game revision `1f5108ce` ran alone in Chromium with software Vulkan, 160 × 90, mid quality, seed 7. Both renderer backends passed all four variants with the same peak draw and triangle counts. The fixture spawned 50 extra enemies, attacked, then added a boss at tick 216. The boss rendered in each case and its peak draw count equalled the overall peak.

| Mode | Peak draws | Peak triangles | WebGL 2 p95 | WebGPU p95 |
|---|---:|---:|---:|---:|
| Solid | 111 | 278,386 | 16.9 ms | 17.7 ms |
| Outline | 113 | 287,354 | 16.9 ms | 17.0 ms |
| Cut | 111 | 342,964 | 16.8 ms | 18.0 ms |
| Cut while covered | 111 | 342,964 | 16.8 ms | 19.7 ms |

Each p95 uses 120 consecutive animation-frame intervals from ticks 95 through 215. All medians rounded to 16.7 ms. Browser scheduling and software rendering limit this comparison. A single sample per configuration cannot establish a hardware FPS ranking. Relative to solid walls, outlines added 8,968 peak triangles and two calls. Lowering columns added 64,578 triangles for newly exposed sides.

```bash
VITE_GRADE_WEBGPU=1 VITE_WALL_COST=1 npm run test:browser -- fightDraws --reporter=verbose --silent=false
npm test -- tests/unit/view/wallVisibility
```

The [visibility tests](../../tests/unit/view/wallVisibility/wallVisibility.test.ts) walk across an occlusion edge in both directions. The conditional cut moved at most 1/12 of its range per tick and stayed still after settling. Across sampled floor cells in all three zones, each newly exposed floor centre within nine metres was reachable in at most twelve hex steps. This check covers seed 7 and samples every 41st cell. It cannot rule out every possible sightline in other layouts.
