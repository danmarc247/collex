# Tasks: Sector Clearance and Boss Summoning

- [x] 1.1 Implement deterministic sector clearance simulation tracking in `src/sim/systems/sectorClearance.ts` (`initialHostiles`, `defeatedHostiles`, `remainingHostiles`, `clearancePct`).
- [ ] 1.2 Add straggler minimap ping logic when `1 <= remainingHostiles <= 5`.
- [ ] 1.3 Implement 120-step `bossSummonTelegraph` state, telegraph beacon, HUD alert, and foley alarm cue upon reaching zero hostiles.
- [x] 1.4 Implement guaranteed walkable boss spawn tile selection (`>= 8 m` from K-04 with farthest fallback).
- [ ] 1.5 Implement sector exit gate lock during clearance/boss fight and unlock upon boss defeat with guaranteed loot payout.
- [x] 2.1 Implement Swiss-brutalist `>= 12px` clearance gauge HUD component and boss HP/stagger banner transition (`bossHud.ts`).
- [x] 3.1 Write unit tests for clearance tracking, straggler pings, and boss telegraph timing.
- [ ] 3.2 Write browser integration tests verifying HUD transitions and extraction gate unlock.
