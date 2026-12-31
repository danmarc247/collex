## 1. Blackout routes in the Stacks
- [ ] 1.1 Define bounded route lengths, an accessible light cue and an escape rule
- [ ] 1.2 Build deterministic junctions from existing Stacks rooms and preserve the route on resume (depends: 1.1)
- [ ] 1.3 Test both branches across seeds for visibility, payout parity, full clears and extraction (depends: 1.2)

## 2. Presentation
- [ ] 2.1 Show both routes, the lamp warning and the dark stretch within the light budget, readable with reduced flashing (depends: 1.2)
- [ ] 2.2 Add REVIEW jumps for the junction and the dark route (depends: 2.1)

## 3. Close
- [ ] 3.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 2.1, 2.2)
