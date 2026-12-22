## 1. Package and adapter

- [x] 1.1 Owner confirms the package (one release, one maintainer) or asks for the own-code fallback of `design.md`
- [x] 1.2 Failing contract tests `tests/unit/level/scatterAdapter.test.ts`: disc claim, route keep-out and spacing examples of the spec; single-import-site test
- [x] 1.3 `npm install --save-exact @homie-rocks/scatter@0.1.0`; `src/sim/level/scatterAdapter.ts` exports the three types; check `npm run typecheck` sees the package types

## 2. Tables and placement

- [x] 2.1 Failing unit tests `tests/unit/level/scatter.test.ts`: tables complete (16 rows), worked examples (20 clutter, 10 for elite), keep-outs on seeds 1 to 30, free floor 55 per cent, solid share caps, banks and gaps, budget formula and trim order, repeat build and stream isolation
- [x] 2.2 `src/sim/level/scatterTuning.ts`: the two tables, keep-out radii, bank and gap lengths, budget numbers, all named with comments and the draw order of the stream
- [x] 2.3 `src/sim/level/scatter.ts`: the placement step; `generate.ts` `decorate()` calls it for sectors and keeps `stampTemplateProps` and the hub path as they are
- [x] 2.4 `src/sim/level/schema.ts`: optional `yaw` on a prop; old levels still parse

## 3. View

- [x] 3.1 Failing browser test in `tests/browser/levelView.browser.test.ts`: draw calls at most 110 in total, one per prop kind per pass, at most 8 prop kinds in use, prop triangles at most 120000 at the fixed camera, litter instance rotated by `yaw`
- [x] 3.2 `src/game/view/level/props/propsView.ts`: use `yaw` when present, no new mesh or material

## 4. Goldens and review

- [ ] 4.1 Update `tests/golden/levels.json` after review of the new hashes (hubs and reference unchanged); run `npm run verify`
- [x] 4.2 Fixed-camera before and after captures for corroded_noir, ferrofluid_forge, white_void and triptych_monolith, plus prop counts per 100 floor cells for 20 seeds each
- [x] 4.3 Owner signs off the amount and placement of clutter
