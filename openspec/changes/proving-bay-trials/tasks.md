## 1. Checkpointed chassis trials
- [ ] 1.1 Design one telegraphed timing room per chassis with alternate cues
- [ ] 1.2 Implement room checkpoints and instant retry using the Proving Bay reset (depends: 1.1)
- [ ] 1.3 Verify all kits, reduced motion, controller input and unchanged progression (depends: 1.2)

## 2. Presentation
- [ ] 2.1 Draw the trial hazards, checkpoint and retry prompt with reduced-motion and sound-off states (depends: 1.2)
- [ ] 2.2 Add REVIEW jumps for the three trials (depends: 2.1)

## 3. Close
- [ ] 3.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 2.1, 2.2)
