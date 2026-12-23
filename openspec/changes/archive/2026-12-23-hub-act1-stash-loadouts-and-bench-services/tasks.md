# Tasks: Hub Sector 1 Stash, Loadouts, and Calibration Bench Services

- [x] 1.1 Implement persistent multi-tab stash data model and Zod schema in `src/sim/economy/stash.ts` and `src/sim/save.ts`
- [x] 1.2 Implement deterministic stash transfer commands (`stash_deposit`, `stash_withdraw`) with `locked` flag protection
- [x] 1.3 Implement quick-swap loadout preset manager (3 slots) in `src/sim/economy/loadouts.ts` with missing item fallback
- [x] 1.4 Implement Outpost-04 1-click quick-prep service rules for stim refill, ailment cleanse, and bulk-scrap scrip conversion
- [x] 1.5 Implement accessible HTML/CSS HUD panels for stash, loadouts, and quick-prep services with `>= 12px` typography floor
- [x] 1.6 Integrate HUD panels with `overlayMachine` for keyboard, Escape, and backdrop dismissal
- [x] 1.7 Add unit tests in `stash.test.ts` for 3-tab persistence, transfers, and locked item validation
- [x] 1.8 Add unit tests in `loadouts.test.ts` for preset save/apply and graceful missing item handling
- [x] 1.9 Test service confirmation, persistence and dismissal in `hubStorage.browser.test.ts`
- [x] 1.10 Run verification checks and attach evidence
