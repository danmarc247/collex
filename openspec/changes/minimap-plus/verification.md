# Verification: `minimap-plus`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A wall hides what is behind it | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.1 | vitest 16/16 pass |
| Enemy in a remembered cell is not drawn | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.2 | vitest 16/16 pass |
| Re-entering restores full brightness | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.3 | vitest 16/16 pass |
| Soft edge | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.4 | vitest 16/16 pass |
| Recompute per hex | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.5 | vitest 16/16 pass |
| Seen elite stays listed | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.6 | vitest 16/16 pass |
| Pack centre | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.7 | vitest 16/16 pass |
| Waypoint writes nothing | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.8 | vitest 16/16 pass |
| Bearing | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.9 | vitest 16/16 pass |
| Fade | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.10 | vitest 16/16 pass |
| Zoom steps | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.11 | vitest 16/16 pass |
| Wheel zoom keeps the point under the cursor | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.12 | vitest 16/16 pass |
| Drag pans, small move clicks | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.13 | vitest 16/16 pass |
| Small window | `tests/unit/hud/minimapGeometry.test.ts` | Collex-minimap.14 | vitest 16/16 pass |
