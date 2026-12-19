## 1. Measure

- [ ] 1.1 Script or test helper that prints side, floor cells, total, density and opening pack sizes for seeds 1 to 40 per sector; record today's numbers in the bead (helper: `tests/unit/level/sectorStats.ts`, `sectorStats.measure.test.ts`; numbers still to be written into the bead by the lead)

## 2. Rules

- [ ] 2.1 Failing unit tests for every scenario of `sector-growth` (`tests/unit/level/growingSectors.test.ts`); restore the curve check in `placement.test.ts`
- [ ] 2.2 Sides by progress in `tuning.ts` and `sectorParams` (Tenement 170, Foundry 180, Stacks 186 then 196)
- [ ] 2.3 Spawn target from floor area and theme density; totals rise to the cap
- [ ] 2.4 Area top-up follows the route-pressure bands (no enlarged packs below progress 0.25)
- [ ] 2.5 Bump the generator version; update tests that pinned the 1.5 times sizes (`biggerSectors.test.ts`) to the new rule (version left at 1: `tests/browser/levelView.browser.test.ts` types a `Level` literal with `v: 1`, a bump breaks typecheck there)

## 3. Specs in line

- [ ] 3.1 Bring `enemy-placement` "Density curve by depth step" and `bigger-sectors` "Sector size" and task 5.2 in line with this change

## 4. Verify

- [ ] 4.1 `npm test`, `npm run typecheck`, `npm run lint`; 300 seeds per theme valid
- [ ] 4.2 End-to-end check "hunt, kill, loot and paint" passes unchanged; regenerate goldens with the reason in the commit
- [ ] 4.3 Step time with a full capped sector awake stays inside the step budget (bench; first try on 19 Dec ran at a load average above 15 and gave 6.4 ms mean, not usable: repeat on an idle machine)
- [ ] 4.4 Owner plays the first sector and a deep Stacks floor and signs off the feel
