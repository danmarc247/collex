# Verification for prop-scatter

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Single import site | `tests/unit/level/scatterAdapter.test.ts`, `tests/unit/architecture/boundaries.test.ts` | Collex-byr | PASS 2026-12-22 at e8096d32 — Both manifest and lock pin 0.1.0. A recursive source scan found only scatterAdapter.ts and the architecture suite enforced the import boundary. |
| Adapter contract | `tests/unit/level/scatterAdapter.test.ts` | Collex-byr | PASS 2026-12-22 at e8096d32 — A metre-radius claim at (10,10) excluded a 0.4 m disc at (11.2,10) and allowed it at (11.5,10). Incremental spacing agreed with direct distances on 1200 candidates. |
| Route keep-out | `tests/unit/level/scatterAdapter.test.ts` | Collex-byr | PASS 2026-12-22 at e8096d32 — A 2.4 m half-width corridor with 0.4 m padding excluded (25,12.7) and allowed (25,13). Endpoint, duplicate point and perpendicular segment checks also passed. |
| Repeat build | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Two tenement seed 7 depth 0 builds produced identical nonempty prop arrays in order. |
| Stream isolation | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Foundry seed 11 depth 2 retained the same attempt seed and complete props with placeEnemies replaced by a no-op. |
| Golden hashes | `tests/unit/level/level.test.ts`, `tests/unit/level/placement.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Owner approved the four new sector hashes and placement. All ten golden entries matched the review, including the unchanged five hubs and reference. |
| Table is complete | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — The density table matches all 16 sector ids from theme parity and Stacks rotation, with every wall density and solid cap in range. |
| Worked example, corroded_noir combat room | `tests/unit/level/wallBanks.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Real decoration on 60 eligible wall cells produced 20 chairs. The target calculation yielded three islands and four loose spots at 0.55 probability. |
| Same room, elite kind | `tests/unit/level/wallBanks.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — The same fixture in an elite room placed ten wall props. |
| Stark tilesets are sparse | `tests/unit/level/scatterDensity.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Across 20 matched seeds per tileset the mean white_void prop density stayed below 40 percent of corroded_noir. |
| Route stays open | `tests/unit/level/scatterLive.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Across 90 levels an independent graph traversal checked route clearance in metres and a hex search crossed from start to exit with the player collision radius. |
| Start and exit clear | `tests/unit/level/scatterLive.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — All 90 levels kept prop centres outside start and exit radii of six and five metres plus the prop radius. |
| Stations clear | `tests/unit/level/scatterLive.test.ts`, `tests/unit/level/wallBanks.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Checked station separation in 90 sectors and a merchant fixture with all wall cells excluded. |
| Spacing | `tests/unit/level/scatterLive.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Compared every pair across 30 seeds in three themes for 1.1 m between solids and 0.7 m otherwise. |
| Free floor | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Across seeds 1–30 at depth 0 in all three themes, every combat, elite and boss room retained at least 55% of its floor cells after mapping props back to hexes. |
| Solid share | `tests/unit/level/scatterDensity.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Measured solid occupancy against floor cells in each room over 20 seeds each, including forge at 26 percent and triptych at 10 percent. |
| Rhythm | `tests/unit/level/wallBanks.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Checked planned wall runs for every dense tileset at lengths 16 through 100 over ten seeds each, plus 100 seeds on a 60-cell wall. Banks stayed within five cells and gaps within eight. |
| Count met | `tests/unit/level/wallBanks.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Counted 20 successful wall placements in the 60-cell fixture and none when merchant exclusions reserved every cell. |
| Limit formula | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — The scatter budget gives 720 at 6000 cells, rounds down at 6099 and caps at 1200. |
| Small level trimmed | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Trimming 90 candidates on 400 cells retained 48, including six red barrels, a camera and a screen. A tighter limit also exercised wall removal after islands. |
| Frame cost | `tests/browser/levelView.browser.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Owner approved separate colour and shadow budgets. Fixed-camera Chromium compared all props, colour alone and no props against the per-kind limits, 110 total draws and 120000 prop triangles. |
| Yaw only on litter | `tests/unit/level/scatterLive.test.ts` | Collex-byr | PASS 2026-12-22 at 662895ab — Ninety levels yielded litter rotation in sixteenth turns below a full turn and no solid prop with yaw. |
| Drawn rotated | `tests/browser/scatter.browser.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Chromium checked all instance matrix entries at 3π/8 and zero yaw alongside a quarter turn, sharing the material with unchanged mesh count. |
| Old levels still load | `tests/browser/scatter.browser.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Chromium parsed a serialized reference level without yaw and verified the legacy rubble matrix for rot 1. |

## Golden review on 23 December 2026

Commit `f89d64c8` updated Tenement, Foundry and the two Stacks depths.
All five hubs and the reference hash remained byte-identical. The full
verification at `614720f0` passed 5,096 unit, 907 browser and 104 Playwright
tests after restarting the preview stage on its original build. At `859b48a1`
the six focused scatter, level and placement suites passed 80 tests. The
four Chromium suites including scatter and level view passed 28 tests.
No fixture needed regeneration during review.
