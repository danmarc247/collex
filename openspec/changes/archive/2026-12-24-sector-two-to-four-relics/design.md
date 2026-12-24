# Design: Signature relics of Sectors II to IV

Skills: `game-systems`, `test-strategy`, `content-standards`.

## Decision: same drop rule, one relic

`signatureDrops.ts` already works per Zone with any number of relics, so nine rows are enough. Sector II is played at levels 7 to 12: its bosses mostly raise the chance there and pay on a later visit, as in Sector I.

## Decision: nine different triggers

| Relic | Trigger | Closest existing effect, and the difference |
|---|---|---|
| Clean Acquittal | evaded attack | Missed Mark freezes the attacker; this gives a second dodge |
| Opposite Poles | weapon hit | Dead Channel pulls to the player after standing still; this pushes two enemies together |
| Overflow Valve | kill of an ailing enemy | none passes ailments on |
| Ultraviolet Reserve | pause, then hit | Mirror Clause repeats behind the player; this reaches behind the target |
| Three-Party Accord | changing targets | none rewards it |
| Return Angle | shot meets a wall | none changes the path of a shot |
| Blank Allowance | stim | none reacts to it; Blueprint Harness blocks only what reaches the player |
| Plotted Course | running | Blot Treads needs a dodge across paint |
| Frost Escrow | kill | Afterimage leaves a decoy; this leaves cover at a place |

## Decision: loop safety by construction

An earlier effect retriggered itself 16 times because its own hits counted as triggers. Here a weapon hit is reported only by the strike and the player's projectile (`noteWeaponHit`), never read from `hit` events. Damage of a relic is `secondary`: no chain, splash or combo. Kill effects take one death per call and have a pause. A bounced shot is remembered and bounces no second time.

## Decision: memory

The state of the nine lives in one small record per world and level (`relics/sector/runtime.ts`), beside the runtime of the Sector I relics. It ends with the level and is not saved.

## Finale fissure (Collex-b7j7)

The spec of `six-boss-archetypes` names a ground fissure for the Pale Sovereign, but the live fight has only rings and the laser. The owner wants the difficulty of the finale unchanged. The fissure takes the turn of some rings instead of coming on top: ring, ring, fissure below 75 % health, and laser, ring, laser, ring, fissure below 40 %. So never more than one special attack of the boss runs. Replacing every second ring was tried first and shortened the fight more. Results: `verification.md`.

# Measurements

## Balance of the templates (Collex-7nnw.8)

Scripted player, seed 7, minutes to clear the Zone. "All nine" is an upper limit: every effect active from the first step, although no character can wear all nine. All 18 runs were cleared at the first try without a death. In the unchanged game the same nine templates also passed.

| Template | Level and Zone | Without | All nine |
|---|---|---|---|
| Optic Marksman | 10 `ferrofluid_forge` | 18.4 | 17.1 |
| Optic Marksman | 15 `triptych_monolith` | 19.8 | 18.0 |
| Optic Marksman | 20 `white_void` | 10.2 | 9.5 |
| Vanguard Breacher | 10 `ferrofluid_forge` | 23.6 | 25.7 |
| Vanguard Breacher | 15 `triptych_monolith` | 21.9 | 21.5 |
| Vanguard Breacher | 20 `white_void` | 12.3 | 13.4 |
| Arc Technician | 10 `ferrofluid_forge` | 34.8 | 34.7 |
| Arc Technician | 15 `triptych_monolith` | 23.7 | 24.2 |
| Arc Technician | 20 `white_void` | 16.1 | 16.0 |

The templates still do not finish a Zone 5 levels ahead: 9 of 9 at levels 10, 15 and 20, without the relics. Limits: one seed; only one Zone per Sector; the script does not plan around the relics.

## Finale fissure (Collex-b7j7)

`tests/unit/sim/finaleRuntime.test.ts` passed 2026-12-23: the fissure is shown for at least 30 steps, keeps its place, hits once inside a crack and never beside it. It takes the turn of a ring, so the boss never runs two special attacks at once.

Mortal finale, scripted player, seeds 1 to 10 per weapon, on the same code with and without the fissure. Nobody died in any run and no stim was used.

| Weapon | Boss fight, median, before | With the fissure | Lowest health, median | Biggest hit, share of health |
|---|---|---|---|---|
| Halberd | 222 s | 213 s | 91 % → 90 % | 11 % → 11 % |
| Baton | 373 s | 287 s | 86 % → 88 % | 12 % → 12 % |
| Shotgun | 169 s | 167 s | 100 % → 98 % | 10 % → 10 % |
| Rifle | 272 s | 266 s | 100 % → 100 % | 0 % → 5 % |

The fight becomes neither harder nor longer, so the fissure stays in play. For the baton it becomes 23 % shorter: open point for the owner. A first version with a fissure in place of every second ring gave 269 s for the baton and was dropped.

`tests/unit/sim/finaleLength.test.ts` fails for the shotgun with and without this change: the twelve operatives last 62.6 s, the limit is 60 s.
