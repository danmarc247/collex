# Proposal review

Replace each planning check with a gameplay test before closing its bead.

## ARPG proposal coverage

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Roster check | `tests/unit/sim/lateSectorFairness.test.ts`, `tests/unit/sim/combatFairness.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Elite strike | `tests/unit/sim/tactical/eliteWarning.test.ts` "an elite $kind $archetype warns long enough to react" | Collex-n58p.3 | Passed 2026-12-30 |
| Aura visible | `tests/unit/sim/combatFairness.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Stagger resistance values | `tests/unit/rulebook/damage-model.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Baton staggers a Proxy Frame in five hits | `tests/unit/rulebook/damage-model.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Armoured bodies resist | `tests/unit/rulebook/damage-model.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Stagger lasts 40 steps | `tests/unit/rulebook/damage-model.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Flinch of a lesser enemy | `tests/unit/sim/tactical/packFlinch.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Firm after a flinch | `tests/unit/sim/tactical/packFlinch.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Knockback of a halberd | `tests/unit/rulebook/damage-model.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Frozen does not stagger | `tests/unit/rulebook/damage-model.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Reference values <!-- scenario-id: enemies-shared-behaviour-states-reference-values --> | `tests/unit/rulebook/enemies.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Every strike is telegraphed | `tests/unit/rulebook/enemies.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Stagger cancels the strike | `tests/unit/rulebook/enemies.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Cooldown spaces attacks | `tests/unit/rulebook/enemies.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Dead player calms the room | `tests/unit/rulebook/enemies.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Frozen is not hit-stunned twice | `tests/unit/rulebook/enemies.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Ranges per tier | `tests/unit/ecology.test.ts` | Collex-n58p | Passed 2026-12-30 |
| First zone boss and the starter combination | `tests/unit/sim/tactical/firstBoss.test.ts`; also `tests/unit/sim/bossFightLength.test.ts` and `tests/unit/sim/riflePacing.test.ts`, unchanged | Collex-n58p.1 | Passed 2026-12-30 at boss health 3.0 |
| Swarm species | `tests/unit/ecology.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Core species | `tests/unit/ecology.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Heavy and elite species | `tests/unit/ecology.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Boss per tileset | `tests/unit/ecology.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Zone trophies | `tests/unit/sim/sectorFiveRelics.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Finale trophies | `tests/unit/sim/sectorFiveRelics.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Bind trophy | `tests/unit/sim/sectorFiveRelics.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Dodge costs 20 | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Refusal below cost | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Kills refill | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-n58p | Passed 2026-12-30 |
| No regeneration while rolling | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Caffeine raises the cap | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Eight pulses | `tests/unit/sim/lastingSkills.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Other skills go on | `tests/unit/sim/lastingSkills.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Two pulses poison | `tests/unit/sim/tactical/slurryPulses.test.ts` | Collex-n58p.1 | Passed 2026-12-30 |
| Starter combination in play | `tests/unit/sim/tactical/starterPair.test.ts`, per chassis: "level 3 binds the pair to empty keys and leaves the others alone" and the tests below it; `tests/unit/game/comboReviews.test.ts` "the combination jump shows the prompt, has both skills on keys, and they set off Volatile Slag" | Collex-n58p.1 | Passed 2026-12-30 |
| Prompt for the first combination | `tests/browser/comboHint.browser.test.ts` (keys, pad, mouse, pause menu, reduced motion, small and wide pictures); `tests/unit/hud/comboHintFeed.test.ts` | Collex-n58p.1 | Passed 2026-12-30 |
| No free key | `tests/browser/comboHint.browser.test.ts` "a skill on no key sends the player to the skill panel"; `tests/unit/sim/tactical/starterPair.test.ts` | Collex-n58p.1 | Passed 2026-12-30 |
| Only while the pair is new | `tests/unit/sim/tactical/starterPair.test.ts` "an old character at level %i gets the pair without a migration; prompt: %s" (3, 5, 6, 24) | Collex-n58p.1 | Passed 2026-12-30 |
| No prompt for a player who chose | `tests/unit/sim/tactical/starterPair.test.ts` "a bar the player filled is untouched and gets no prompt, now or later", "taking a skill of the pair off its key ends the prompt" | Collex-n58p.1 | Passed 2026-12-30 |
| Impact and execution in play | `tests/unit/sim/tactical/finisherArc.test.ts`; drawing and sound in `tests/unit/fx/finisherArcView.test.ts`; `tests/unit/game/comboReviews.test.ts` "the arc jump makes the third strike jump to a neighbour, again and again" | Collex-n58p.2 | Passed 2026-12-30 |
| Reaction and contrast in play | `tests/unit/sim/tactical/packFlinch.test.ts` "a pack under a steady %s still gets its strikes out, next to an elite that winds up" (halberd, baton, shotgun); `tests/browser/markerContrast.browser.test.ts` "%s: overlapping effects of the player never hide the marker of an elite" (in motion, reduced motion) | Collex-n58p.3 | Passed 2026-12-30 |
| Damage type by ear | `tests/unit/audio/damageSounds.test.ts` | Collex-n58p.3 | Passed 2026-12-30. Nobody has listened to the sounds yet. |
| Player effects are not danger | `tests/unit/fx/enemyContrast.test.ts` (full and reduced effects) | Collex-n58p.3 | Passed 2026-12-30 |
| Precision dodge in play | `tests/unit/sim/tactical/preciseDodge.test.ts` "two strikes in one dodge pay once, up to the maximum, and an empty dodge pays nothing"; `tests/unit/game/reviewTactical.test.ts` "precise-dodge: a dodge just before the strike gives energy back" | Collex-n58p.4 | Passed 2026-12-30 |
| One threat, two dodges | `tests/unit/sim/tactical/preciseDodge.test.ts` "one threat pays once across two dodges" | Collex-n58p.4 | Passed 2026-12-30 |
| Refund shown | `tests/unit/fx/preciseDodgeCue.test.ts` | Collex-n58p.4 | Passed 2026-12-30 |
| Debt per swing | `tests/unit/rulebook/weapons.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Detonation on the ninth hit | `tests/unit/rulebook/weapons.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Debt scales with crowd size | `tests/unit/rulebook/weapons.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Detonation damage | `tests/unit/rulebook/weapons.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Detonation staggers | `tests/unit/rulebook/weapons.test.ts` | Collex-n58p | Passed 2026-12-30 |
| Respawn clears the debt | `tests/unit/rulebook/weapons.test.ts` | Collex-n58p | Passed 2026-12-30 |
