## Approach

Measure relic use cases and damage envelopes against calibrated peers. Prototype one conversion for a nonstandard gear and chassis pairing.

## Verification

Verify damage caps, cooldown carryover, item persistence and absence of universal upgrades. Keep all state local to the character.

## Four chase effects

Returning Shot Visor returns shots at 70% damage per pass. Contagious Decoy Coat leaves a dodge decoy carrying the active ailments for their remaining duration. Undertow Hammer pulls nearby foes on every third melee strike and charges energy per attack. Second Blast Badge repeats a detonation after 42 ticks at 50% damage. Budget each against lost affix slots. Forbid recursive returns, decoys and repeats. Clear pending effects on zone exit.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- A relic called Returning Shot Visor already ships. The new effect replaces its old one under the same id, so owned copies convert. Its former pull moves to Undertow Hammer. `boss-signature-relics` changes with it.
- Contagious Decoy Coat, Undertow Hammer and Second Blast Badge are new relics of the Sector V zone bosses, which have none in this list. Check `sectorFiveRelics.ts` first and do not take away what those bosses drop today.
- Returned shots, decoys and echoes are secondary hits. They start no relic, arc or ailment combo.
- Runtime state follows `relicRuntime`: gone with the level, never saved.

## Measured: existing relics against calibrated peers (task 1.1)

Trial: `tests/unit/fixtures/relicTrial.ts`. A hero of level 24 in plain Epic gear fights 16 enemies with 5000 health (elites three times that) for 60 s per seed, with two skills that set off combos. The relic at calibration 0 meets the same item with the same rolls at calibration 5 and no effect. Values are shares of the peer over six seeds, so 1.00 means equal. Between seeds, damage moves by a few percent and damage taken by about 10 %.

| Relic | Weapon | Dealt | Taken | Energy |
|---|---|---|---|---|
| Stim Blast Gloves | pole-cannon / rifle | 1.00 / 1.01 | 0.95 / 1.04 | 1.00 / 0.99 |
| Paint Shock Boots | pole-cannon / rifle | 0.95 / 0.95 | 1.12 / 0.95 | 0.99 / 0.98 |
| Emergency Shield Vest | pole-cannon / rifle | 0.95 / 0.99 | 1.10 / 1.13 | 1.01 / 0.98 |
| Double Dodge Goggles | pole-cannon / rifle | 1.05 / 1.01 | 1.04 / 0.86 | 1.00 / 1.01 |
| Returning Shot Visor, old effect | baton / pole-cannon | 1.00 / 1.01 | 1.01 / 1.06 | 1.00 / 1.00 |
| Returning Shot Visor, old effect | rifle / shotgun | 1.00 / 1.00 | 1.02 / 0.99 | 1.00 / 1.01 |
| Quick Recharge Gloves | pole-cannon / rifle | 1.04 / 1.01 | 1.04 / 1.04 | 1.06 / 1.00 |
| Ice Pillar Rifle | rifle | 0.86 | 1.48 | 0.97 |
| Tripwire Rifle | rifle | 0.90 | 1.11 | 1.01 |
| Mirror Strike Hammer | pole-cannon | 1.05 | 0.98 | 0.99 |
| Magnet Gloves | pole-cannon / rifle | 0.99 / 1.00 | 0.83 / 0.90 | 1.01 / 1.00 |
| Contagion Badge | pole-cannon / rifle | 1.01 / 1.00 | 1.00 / 1.00 | 1.00 / 1.00 |
| Running Charge Boots | pole-cannon / rifle | 0.92 / 0.92 | 0.89 / 1.08 | 0.98 / 0.98 |
| Ricochet Shotgun | shotgun | 0.85 | 0.86 | 1.00 |
| Triple Target Vest | pole-cannon / rifle | 0.99 / 0.94 | 1.00 / 1.11 | 1.01 / 0.98 |
| Charged Strike Baton | baton | 0.89 | 0.92 | 0.99 |

Findings: relics deal 85 to 105 % of a peer at calibration 5, and the old Returning Shot Visor did nothing measurable with any weapon. That is the relic this change converts. Contagion Badge stays at 1.00 because trial enemies rarely die, so the trial says nothing about it.

Budget for the four: 75 to 112 % of the peer in damage dealt, at least 70 % in damage taken, and never clearly better in all three measures.

## Measured: the four (task 2.3)

Same trial, eight seeds, final numbers and affix slots.

| Relic | Weapon | Dealt | Taken | Energy |
|---|---|---|---|---|
| Returning Shot Visor | rifle | 0.94 | 1.02 | 0.99 |
| Returning Shot Visor | shotgun | 0.97 | 0.87 | 1.05 |
| Returning Shot Visor | pole-cannon / baton | 1.00 / 1.00 | 1.02 / 1.00 | 1.00 / 1.00 |
| Contagious Decoy Coat | pole-cannon | 0.91 | 1.01 | 0.99 |
| Contagious Decoy Coat | rifle | 0.86 | 0.87 | 0.96 |
| Contagious Decoy Coat | baton | 0.85 | 1.00 | 1.01 |
| Undertow Hammer | pole-cannon | 0.94 | 0.85 | 1.57 |
| Second Blast Badge | pole-cannon / baton | 0.99 / 1.02 | 1.06 / 1.11 | 0.98 / 0.97 |
| Second Blast Badge | rifle / shotgun | 1.03 / 0.98 | 1.03 / 0.90 | 0.99 / 1.00 |

All stay inside the budget. `tests/unit/sim/relicEnvelope.test.ts` repeats the main weapon of each with two seeds.

## Decisions during the work

- Bases: Contagious Decoy Coat is a chest piece, Undertow Hammer a pole-cannon and Second Blast Badge a lanyard, so every Sector V boss fills another slot. Their icons exist.
- Prices: Returning Shot Visor pays with damage per hit, Undertow Hammer with 6 energy per strike, Contagious Decoy Coat and Second Blast Badge with affix slots (two in all). The affix pair of the tier is kept, so `rarity-roles` stays true.
- A return never strikes the enemy it was spent on again, gets its piercing back and ends at the player. Shots of skills are not returned, and Ricochet Shotgun does not bounce a shot on its way back.
- The echo of Mirror Strike Hammer is no strike for Undertow Hammer.
- The repeat of a slag detonation leaves no second cloud. It is one burst at half damage.
- The Sector V relic comes on top of the trophy, by the same chance as every other signature relic: at most one more item per boss kill, 20 % at the first. The alternative is to let it replace the plainest item, as the Recursion contract does.
