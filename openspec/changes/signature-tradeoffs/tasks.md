## 1. Build-defining signature relics
- [ ] 1.1 Measure relic use cases and damage envelopes against calibrated peers
- [ ] 1.2 Prototype one conversion for a nonstandard gear and chassis pairing (depends: 1.1)
- [ ] 1.3 Verify damage caps, cooldown carryover, item persistence and absence of universal upgrades (depends: 1.2)

## 2. Four chase effects
- [ ] 2.1 Test and implement Returning Shot Visor and Contagious Decoy Coat including expiry and return limits (depends: 1.2)
- [ ] 2.2 Test and implement Undertow Hammer and Second Blast Badge including energy, echo and zone cleanup (depends: 1.2)
- [ ] 2.3 Compare all four sidegrades with calibrated peers and show costs in inventory (depends: 2.1, 2.2, 1.3)

## 3. Presentation
- [ ] 3.1 Give the four effects a visible and audible cue within the effect budget, with a reduced-motion state (depends: 2.1, 2.2)
- [ ] 3.2 Add a REVIEW pack that holds the four relics and their calibrated peers (depends: 2.3)

## 4. Close
- [ ] 4.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 3.1, 3.2)
