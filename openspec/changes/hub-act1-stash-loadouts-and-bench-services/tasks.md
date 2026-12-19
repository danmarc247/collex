# Tasks: Hub Act 1 Stash, Loadouts, and Calibration Bench Services

- [ ] 1.1 Implement persistent multi-tab stash data model and Zod schema in `src/sim/economy/stash.ts` and `src/sim/save.ts`
- [ ] 1.2 Implement deterministic stash transfer commands (`stash_deposit`, `stash_withdraw`) with `locked` flag protection
- [ ] 1.3 Implement quick-swap loadout preset manager (3 slots) in `src/sim/economy/loadouts.ts` with missing item fallback
- [ ] 1.4 Implement Outpost-04 1-click quick-prep service rules for stim refill, ailment cleanse, and bulk-scrap scrip conversion
- [ ] 1.5 Implement accessible HTML/CSS HUD panels for stash, loadouts, and quick-prep services with `>= 12px` typography floor
- [ ] 1.6 Integrate HUD panels with `overlayMachine` for keyboard, Escape, and backdrop dismissal
- [ ] 1.7 Add unit tests in `stash.test.ts` for 3-tab persistence, transfers, and locked item validation
- [ ] 1.8 Add unit tests in `loadouts.test.ts` for preset save/apply and graceful missing item handling
- [ ] 1.9 Add browser integration tests in `stashServices.browser.test.ts` under `?forceWebGL=1`
- [ ] 1.10 Run verification checks and attach evidence
