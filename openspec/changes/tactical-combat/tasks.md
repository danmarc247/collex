
## 1. Teach combinations and reward precise defence
- [ ] 1.1 Guarantee Slag access and a one-time hint on fresh and restored characters, test every chassis
- [ ] 1.2 Implement shock execution with deterministic target order and test secondary proc suppression
- [ ] 1.3 Test and implement stagger immunity, damage sounds and hazard visibility with reduced effects
- [ ] 1.4 Add elite timing and precision dodge refund tests for overlaps, misses and cancellation exploits
- [ ] 1.5 Compare seeded pack times, boss survival and attack cadence across weapon families (depends: 1.1, 1.2, 1.3, 1.4)

## 2. Presentation and proof
- [ ] 2.1 Show the one-time combination prompt in the HUD with keyboard, gamepad and reduced-motion states (depends: 1.1)
- [ ] 2.2 Draw the shock arc and give each damage type its own hit sound within the voice budget (depends: 1.2, 1.3)
- [ ] 2.3 Show the energy refund of a precision dodge on two feedback channels (depends: 1.4)
- [ ] 2.4 Add REVIEW jumps for the combination, the shock arc and the elite windup (depends: 2.1, 2.2, 2.3)

## 3. Close
- [ ] 3.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 2.1, 2.2, 2.3, 2.4)
