# Verification for enemy-mesh-quality

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry check | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Today's static files | `scripts/asset-lint.mjs` | Collex-8an | Pending replacement. Cortex Walker now has 15 joints, below the grunt minimum of 41. See Collex-jha. |
| Over budget | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. A synthetic 6400-triangle grunt reports the 6000-triangle limit and zero joints. |
| Class mapping | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. The CLI accepts the shipped 41-joint stand-in as a grunt. |
| Boss budget is one number | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. At-limit and over-limit checks read the exported boss budget. |
| Worked example | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Texture estimates checked separately from the ten-model cap. Eleven models exceed the count at 46.9 MB. |
| Distinct count | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Stand-in | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Every shared rig clip reference resolves in anim_medium.glb. |
| Missing clip | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Removing Walking_B from the test set identifies standin and the clip. |
| Idle to walk | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Hit while attacking | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Runner passes | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. The production locomotion function returns 1.05 for the reference runner. |
| Stand-in fails until a jog clip exists | `tests/unit/actors/meshBar.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. The stand-in runs at 0.58. A simulated jog speed gives 0.94. The jog asset is still outstanding. |
| Measured sliding | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Far grunt | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Very far | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Same time | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Sheet lists all | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Red row | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Batch 1 done | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Retired file | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
| Missing line | `tests/unit/content/assetSources.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. The unmatched file list must be empty and each recorded source must include a licence. |
| Atlas-09 | Planned check in `tests/browser/enemies.browser.test.ts` | Collex-8an | Pending |
