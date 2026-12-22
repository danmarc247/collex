# Verification for prop-scatter

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Single import site | `tests/unit/level/scatterAdapter.test.ts`, `tests/unit/architecture/boundaries.test.ts` | Collex-byr | PASS 2026-12-22 at e8096d32 — Both manifest and lock pin 0.1.0. A recursive source scan found only scatterAdapter.ts and the architecture suite enforced the import boundary. |
| Adapter contract | `tests/unit/level/scatterAdapter.test.ts` | Collex-byr | PASS 2026-12-22 at e8096d32 — A metre-radius claim at (10,10) excluded a 0.4 m disc at (11.2,10) and allowed it at (11.5,10). Incremental spacing agreed with direct distances on 1200 candidates. |
| Route keep-out | `tests/unit/level/scatterAdapter.test.ts` | Collex-byr | PASS 2026-12-22 at e8096d32 — A 2.4 m half-width corridor with 0.4 m padding excluded (25,12.7) and allowed (25,13). Endpoint, duplicate point and perpendicular segment checks also passed. |
| Repeat build | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Two tenement seed 7 depth 0 builds produced identical nonempty prop arrays in order. |
| Stream isolation | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Foundry seed 11 depth 2 retained the same attempt seed and complete props with placeEnemies replaced by a no-op. |
| Golden hashes | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Table is complete | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — The density table matches all 16 sector ids from theme parity and Stacks rotation, with every wall density and solid cap in range. |
| Worked example, corroded_noir combat room | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Same room, elite kind | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Stark tilesets are sparse | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Route stays open | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Start and exit clear | Planned check in `tests/unit/level/scatter.test.ts` | Collex-byr | Pending — tenement seed 1 depth 0 has nearest solid props 3.873 m from start and 2.835 m from exit. |
| Stations clear | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Spacing | Planned check in `tests/unit/level/scatter.test.ts` | Collex-byr | Pending — tenement seed 1 depth 0 has a solid pair 1.062 m apart. |
| Free floor | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Across seeds 1–30 at depth 0 in all three themes, every combat, elite and boss room retained at least 55% of its floor cells after mapping props back to hexes. |
| Solid share | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Rhythm | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Count met | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Limit formula | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — The scatter budget gives 720 at 6000 cells, rounds down at 6099 and caps at 1200. |
| Small level trimmed | `tests/unit/level/scatter.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Trimming 90 candidates on 400 cells retained 48, including six red barrels, a camera and a screen. A tighter limit also exercised wall removal after islands. |
| Frame cost | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Yaw only on litter | Planned check in `tests/browser/levelView.browser.test.ts` | Collex-byr | Pending |
| Drawn rotated | `tests/browser/scatter.browser.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Chromium checked all instance matrix entries at 3π/8 and zero yaw alongside a quarter turn, sharing the material with unchanged mesh count. |
| Old levels still load | `tests/browser/scatter.browser.test.ts` | Collex-byr | PASS 2026-12-22 at 26300688 — Chromium parsed a serialized reference level without yaw and verified the legacy rubble matrix for rot 1. |
