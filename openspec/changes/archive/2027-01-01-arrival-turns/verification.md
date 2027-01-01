# Automated coverage

The camera and loading checks below exercise the implementation. Hardware recordings and live timing reviews are tracked separately in Beads.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening | `tests/unit/rulebook/camera-controls.test.ts` | Collex-uwiq.1 | Passed 2026-12-30 |
| Travel | `tests/unit/rulebook/camera-controls.test.ts` | Collex-uwiq.1 | Passed 2026-12-30 |
| Stall after loading | `tests/unit/rulebook/camera-controls.test.ts` | Collex-uwiq.1 | Passed 2026-12-30 |
| Motion preferences | `tests/unit/rulebook/camera-controls.test.ts` | Collex-uwiq.1 | Passed 2026-12-30 |

## Arrival recordings

Zone 0 and the Outpost are in review/2026-12-31/arrival/{zone0,hub}.mp4. The regular Zone is in review/2027-01-01/arrival/zone.mp4 (saved Corroded Noir, Windows Brave WebGPU, 1600 × 900 viewport, 462 captured frames over 12.98 s converted to 30 fps). The dial reaches 100 before the turn and the HUD returns at the end. There are long gaps during preparation, including a 1.69 s page stall. This is visual evidence of the camera path, not a smooth loading benchmark.
