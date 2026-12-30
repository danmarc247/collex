# Verification

Run on 2026-12-30 on the shared working tree. Unit: `npx vitest run <file>`. Browser: Chromium on WebGL 2.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Recruiting an operator and then playing solo | `tests/unit/sim/relayPartners/parity.test.ts`: "a whole zone with an operator and then solo: both finish, with equal health and payout" and "the same seed and input give the same enemies, paths, health, XP and items in every step" | Collex-atkn | Passed 2026-12-30 |
| Choosing an operator at the gate | `tests/unit/sim/relayPartners/choice.test.ts`: "takes one of three operators …"; `tests/browser/partner.browser.test.ts`: "the gate asks an operator and sends them home with the keyboard / gamepad" | Collex-atkn | Passed 2026-12-30 |
| No partner outside scaled replays | `tests/unit/sim/relayPartners/choice.test.ts`: "is refused before all 15 first clears and inside a zone"; `tests/unit/sim/relayPartners/calls.test.ts`: "nobody speaks without a choice, in the outpost, or in the run of another zone" | Collex-atkn | Passed 2026-12-30 |
| Closing the game during a run with a partner | `tests/unit/sim/relayPartners/choice.test.ts`: "the partner of a run is still there after closing the game on a lower floor" and five cases of damaged saves | Collex-atkn | Passed 2026-12-30 |
| A group comes from behind | `tests/unit/sim/relayPartners/calls.test.ts`: "a group from behind is called once with its size and place, one from the front is not" | Collex-atkn | Passed 2026-12-30 |
| A dangerous attack winds up | `tests/unit/sim/relayPartners/calls.test.ts`: "an elite attack is named while it winds up …", "an elite ability without a wind-up is named by its mark on the floor …", "every boss attack she names is the one that is marked on the floor" | Collex-atkn | Passed 2026-12-30 |
| The last enemies are out of sight | `tests/unit/sim/relayPartners/calls.test.ts`: "eight left: a point on the way, until the radar takes over at five" and "following the point again and again leads to the enemy" | Collex-atkn | Passed 2026-12-30 |
| The reason for a call ends | `tests/unit/sim/relayPartners/calls.test.ts`: "the call stops in the step in which the group dies, gives up, or the hero falls" | Collex-atkn | Passed 2026-12-30 |
| Training an operator | `tests/unit/sim/relayPartners/choice.test.ts`: "one finished replay raises the operator by one and ends the partnership"; `tests/unit/sim/relayPartners/calls.test.ts`: "a trained operator sees farther, names sooner and counts earlier" | Collex-atkn | Passed 2026-12-30 |
| Reading a call without sound | `tests/browser/partner.browser.test.ts`: "the chip gives number and side in words …", "with subtitles off the chip stays and no line appears"; `tests/unit/view/partnerMarks.test.ts` | Collex-atkn | Passed 2026-12-30 |
| A story line is on the screen | `tests/browser/partner.browser.test.ts`: "while a story line shows there is neither line nor sound …", "a story line takes the place of the operator at once", "calls in quick succession are heard once" | Collex-atkn | Passed 2026-12-30 |

Determinism: `parity.test.ts`, "a run with a partner repeats itself, calls included". The bot plays 2400 steps for each operator and every step is compared.

REVIEW jumps: `partner-kroll`, `partner-solis`, `partner-pell`. `tests/unit/game/partnerReview.test.ts` and `tests/browser/partnerLive.browser.test.ts` start each one.

Open: `npm run verify` and the attached screenshot belong to task 3.1 and the lead session.
