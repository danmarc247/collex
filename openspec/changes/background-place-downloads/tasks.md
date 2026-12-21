## 1. Build

- [x] 1.1 Take over the parallel start from `t3/optimize-first-playable-loading`
- [x] 1.2 `filePrefetch.ts`, `nextPlaces.ts` and `placeFiles.ts` with unit tests (depends: 1.1)
- [x] 1.3 Boss model and stations ready before the loading screen lifts, with tests (depends: 1.1)
- [x] 1.4 Title without a level; start builds it; wiring in `game.ts` (depends: 1.2)

## 2. Check

- [ ] 2.1 Browser check: title without level requests, start shows the loading screen, no late requests in a Zone (depends: 1.3, 1.4)
- [ ] 2.2 Measure time to title, first level and hub to Zone before and after; numbers in the bead (depends: 2.1)
