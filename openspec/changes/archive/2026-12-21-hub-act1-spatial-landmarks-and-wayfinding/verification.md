| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| Navigating with conduit colors | Planned unit test (`hub-conduits.test.ts`) & browser test (`hub-wayfinding.spec.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | Automated test suite run in CI |
| WebGL fallback compatibility | Planned browser test (`force-webgl-hub.spec.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | Snapshot verification under `?forceWebGL=1` |
| Identifying service station zones | Planned unit test (`zone-markers.test.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | Component assertion logs |
| Visual separation of station structures | Planned browser test (`station-geometry.spec.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | Visual inspection & depth check |
| Inspecting tactical status in rotunda | Planned unit test (`hologram-diorama.test.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | ECS snapshot binding check |
| Experiencing hub ambiance | Planned unit test (`atmosphere.test.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | Frame budget & flicker sync verification |
| Verifying render performance | Planned benchmark (`hub-perf.bench.ts`) | `hub-act1-spatial-landmarks-and-wayfinding` | 60 FPS profile log |
