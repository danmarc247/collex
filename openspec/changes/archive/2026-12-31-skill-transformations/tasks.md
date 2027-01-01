> Retired on 1 January 2027. All six tasks were cancelled. The original scope is preserved below.

## 1. Choose a projectile behaviour early
- [ ] 1.1 Implement exclusive projectile behaviours and test targeting, damage and proc limits
- [ ] 1.2 Add accessible comparison and save round trips, test old saves, respec costs and gear swaps (depends: 1.1)

## 2. Presentation and proof
- [ ] 2.1 Give each variant its own readable shape and sound within the effect budget (depends: 1.1)
- [ ] 2.2 Compare the variants on single targets and packs and show that none wins both (depends: 1.1)
- [ ] 2.3 Add a REVIEW jump with a pack, a single elite and the variant picker (depends: 1.2, 2.1)

## 3. Close
- [ ] 3.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 2.1, 2.2, 2.3)
