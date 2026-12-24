# Verification

Runs on 23 December 2026 use seed 7 unless the test specifies another fixture. The opt-in campaign replay runs with `CAMPAIGN_REPLAY=1`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| One local clock | `tests/unit/architecture/simTransport.test.ts` and `tests/unit/game/simSteps.test.ts` | Collex-urj3.1 | Passed 2026-12-23. Fixed ticks, command ordering, event draining and travel. |
| Safe hub transactions | `tests/unit/architecture/simTransport.test.ts` | Collex-urj3.2 | Passed 2026-12-23. Paused purchase and storage validation, debug rejection and disposal. |
| Stable observations | `tests/unit/architecture/observations.test.ts` | Collex-urj3.3 | Passed 2026-12-23. JSON round trips, item and transform isolation, recycled entity IDs, frame scope and two worlds. |
| Consistent sector ownership | `tests/unit/content/sectorRegistry.test.ts` | Collex-urj3.4 | Passed 2026-12-23. Catalog parity and rejection of duplicate registrations. |
| Uniform sector travel | `tests/unit/content/sectorTravel.test.ts` | Collex-urj3.5 | Passed 2026-12-23. Deployment, progression, checkpoints and gate locks across all five sectors. |
| Compatible save conversion | `tests/unit/sim/saveMigration.test.ts` | Collex-urj3.6 | Passed 2026-12-23. Named field precedence, unknown record isolation and legacy hydration. |
| Playable test extension | `tests/unit/content/playableSector.test.ts` | Collex-urj3.7 | Passed 2026-12-23. Test-only registration, combat, extraction, save and reload. |
| Production loading isolation | `tests/unit/engine/sectorLoading.test.ts` and `tests/e2e/sectorLoading.spec.ts` | Collex-urj3.8 | Unit tests passed 2026-12-23 for interrupted loads, eviction and import graph checks. All four Chromium sector checks passed. Each visit loaded only its own sector chunk and transferred less than 7.11 MB, including cold startup. |
| Headless campaign replay | `tests/unit/playthrough/campaign/sessionReplay.test.ts` and `tests/unit/architecture/sessionCheckpoints.test.ts` and `tests/browser/sessionCheckpoints.browser.test.ts` | Collex-urj3.9 | Passed 2026-12-23. Node and Chromium agreed on all 16 deployment fixtures after reload. Both full Node runs with the updated gear reached the finale at tick 1,368,266 with event digest -414511519 after reloading in Outpost V. |
| Enforced module boundaries | `tests/unit/architecture/boundaries.test.ts` | Collex-urj3.10 | Passed 2026-12-23. Session bypass, ECS access and private cross-sector import fixtures. |
| Performance and presentation parity | `tests/e2e/crowd-performance.spec.ts` and `tests/e2e/outpost04-hub-interactions.spec.ts` | Collex-urj3.11 | Integrated WebGL 2 checks passed 2026-12-23. Peak simulation p95 was 2.4 ms and peak draw calls were 130. Hardware frame pacing is a separate measurement. |

## Reproduction

Run `CAMPAIGN_REPLAY=1 npx vitest run tests/unit/playthrough/campaign/sessionReplay.test.ts`
for both full seed-7 rifle campaigns. The scripted player fights normally, including deaths and
repeat visits for XP. The driver supplies story facts when an operator signs and when the
final gate asks about dialogue. The digest covers event types in order and their tick numbers
after the prologue. The shorter Chromium test compares deployment state and the first three
ticks of each zone against the same saved fixtures as Node.

[Outpost-04, WebGL 2](../../../../docs/engineering/media/local-session-outpost.png) shows the
first hub with the session-backed HUD. The crowd suite uses Chromium and SwiftShader
on a Ryzen 9 9950X3D under WSL2. Its highest frame p95 was 116.8 ms at 160 × 90.
Software rendering does not establish hardware frame pacing.

## Production loading

The same-source comparison with the loading change toggled reduced the gzip entry closure
from 945,434 to 941,709 bytes. The browser test measured 2,866,346 bytes at the title
(63 requests, below the 5 MB first-view limit). Starting the first playable zone raised
the cumulative transfer to 12,599,071 bytes. It was unchanged three seconds later.
The corresponding earlier title and first-zone observations were 3,636,673 and
12,785,533 bytes. These browser totals include assets and headers.

Cold transfers including startup were 6,509,432 bytes for Sector II, 7,106,332 for III,
6,972,298 for IV and 6,316,234 for V.

## Verification outcome

The integrated run passed type checking, lint, dependency and size checks, 5,337 unit tests,
1,011 Chromium tests, the production build and all 109 Playwright tests. OpenSpec validated
177 items. The final trace check read a supplemental table as scenario rows. After reformatting
the evidence, the trace check passed in isolation and in the shared checkout.
On 24 December the Windows RTX 5090 checks covered WebGPU and WebGL 2 on Brave.
Hub travel and five 50-enemy fights on mid quality reached 2.2 ms simulation p95
and 18.1 ms frame p95. Occasional hitches exceeded 33 ms. Collex-urj3.11 remains
open. See the [measurements](../../../../docs/engineering/quality-gates.md#windows-hardware-measurements)
and local screenshots in `review/2026-12-24-performance/`.
