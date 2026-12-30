# Verification

Each scenario is proved by a gameplay test. All results are from 2026-12-30.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Kill shows in the same step | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-1chv | Passed 2026-12-30 |
| A trial sees the whole step | `tests/unit/sim/provingTrials.test.ts`: finishes its trial with the … | Collex-1chv.3 | Passed 2026-12-30 |
| Prevent stimpack consumption and death | `tests/unit/sim/provingSafety.test.ts` | Collex-1chv | Passed 2026-12-30 |
| A death with another cause during a trial | `tests/unit/sim/provingTrialLoan.test.ts`: after a death with another cause, inside / outside the bay | Collex-1chv.3 | Passed 2026-12-30 |
| Failing the final obstacle | `tests/unit/sim/provingTrials.test.ts`: failing the last room starts that room again at once and loses nothing (3 chassis) | Collex-1chv.3 | Passed 2026-12-30 |
| Finishing a trial | `tests/unit/sim/provingTrials.test.ts`: finishes its trial with the … and leaves with what it had (3 chassis, 5 weapon classes) | Collex-1chv.3 | Passed 2026-12-30 |
| Playing with keys or a gamepad | `tests/unit/game/trialControls.test.ts`: passes its trial with keys / pad (3 chassis); `tests/browser/provingTrial.browser.test.ts`: the console starts and ends a trial with the keyboard / gamepad | Collex-1chv.3 | Passed 2026-12-30 |
| Leaving in any way | `tests/unit/sim/provingTrialLoan.test.ts`: what was borrowed goes back | Collex-1chv.3 | Passed 2026-12-30 |
| Saving during a trial | `tests/unit/sim/provingTrialLoan.test.ts`: in the middle of a trial writes the same file as before it, and loads without a trial | Collex-1chv.3 | Passed 2026-12-30 |
| Damaged trial record | `tests/unit/sim/provingTrialLoan.test.ts`: an old save has none, and a damaged list falls back without losing the character | Collex-1chv.3 | Passed 2026-12-30 |
| Sound off | `tests/unit/hud/trialFeed.test.ts`: the card follows a whole trial and stays still while nothing changes; `tests/browser/provingTrial.browser.test.ts`: the card says in words what sound and motion say, in text of 12 px or more | Collex-1chv.3 | Passed 2026-12-30 |
| Calm marks | `tests/unit/view/provingTrialMarks.test.ts`: reduced motion or reduced flashing: the mark fills in thirds, stands still and never flashes | Collex-1chv.3 | Passed 2026-12-30 |
| Process skill and inventory actions | `tests/unit/sim/skills.test.ts`, `tests/unit/sim/hubStorage.test.ts` | Collex-1chv | Passed 2026-12-30 |
| Emit simulation events | `tests/unit/sim/act1LiveStep.test.ts`, `tests/unit/sim/skills.test.ts`, `tests/unit/sim/stepSkillsPassives.test.ts` | Collex-1chv | Passed 2026-12-30 |

The three REVIEW jumps (`trial-breacher`, `trial-technician`, `trial-marksman`) load in `tests/unit/game/reviewJumps.test.ts`.

## Still open

- `npm run verify` and the attached screenshot (task 3.1).
- Nobody has played the rooms by hand. The tests use a pilot that reads the floor marks, so difficulty and feel are not judged.
