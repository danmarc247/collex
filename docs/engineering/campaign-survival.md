# Campaign survival

## Latest compact route

The [31 December run](campaign-2026-12-31.md) took 4 h 38 min through the finale, including two repeat clears.
The older runs below predate the 27 December change to compact routes.

## Nine runs on 24 December 2026

**All nine characters finished.** Hammer, rifle and shotgun with seeds 7, 11 and 23 each cleared all
15 Zones, four repeats and the Wet Room finale. The measured code is `e1b02297` plus the route search
fix that later landed in `028ce39c`. Later changes to `src/sim` are not covered. The largest are the
boss phase thresholds (50% and 25% instead of 66% and 33%) and ailment build-up without resistance in
`5a4f3dc6`.

| Revision | Finished | Zone attempts | Clears | Deaths | Navigation timeouts |
|---|---:|---:|---:|---:|---:|
| `53af6b4b` | 9/9 | 209 | 180 | 6 | 23 |
| `b550374d` | 7/9 | 169 | 146 | 18 | 5 |
| `e1b02297` with the route fix | 9/9 | 185 | 180 | 4 | 1 |

| Seed | Weapon | Deaths | Lost | Repeats | Minutes | Result |
|---:|---|---:|---:|---:|---:|---|
| 11 | halberd | 1 | 0 | 4 | 431.0 | Finished |
| 11 | rifle | 0 | 0 | 4 | 335.2 | Finished |
| 11 | shotgun | 0 | 0 | 4 | 476.1 | Finished |
| 23 | halberd | 2 | 0 | 4 | 457.9 | Finished |
| 23 | rifle | 0 | 0 | 4 | 402.1 | Finished |
| 23 | shotgun | 0 | 0 | 4 | 443.5 | Finished |
| 7 | halberd | 1 | 0 | 4 | 366.7 | Finished |
| 7 | rifle | 0 | 0 | 4 | 366.2 | Finished |
| 7 | shotgun | 0 | 1 | 4 | 486.8 | Finished |

| Zone | Entry level | Cleared | Deaths | Lost | Minutes | Boss (s) | Most damage including shields | Largest HP hit |
|---|---|---:|---:|---:|---:|---:|---|---:|
| corroded_noir | 1 | 9/9 | 1 | 0 | 22.5 | 129 | rorschach_auditor (boss), melee (51%) | 31.2% |
| subdeck_media | 3 | 9/9 | 0 | 0 | 26.2 | 156 | deck05_sovereign (boss), melee (52%) | 29.0% |
| cyanotype_vault | 5 | 9/9 | 2 | 0 | 39.5 | 210 | prussian_architect (boss), melee (53%) | 32.4% |
| sodium_lightbox | 7 | 9/9 | 1 | 0 | 24.5 | 154 | monolith_arbiter (boss), melee (30%) | 20.3% |
| ferrofluid_forge | 9 | 9/9 | 0 | 0 | 30.0 | 117 | copper_oxide_king (boss), melee (69%) | 22.2% |
| amber_dew | 11 | 9/9 | 0 | 0 | 35.0 | 73 | overheating, hazard (43%) | 20.3% |
| bloom_gallery | 13 | 9/9 | 0 | 0 | 18.0 | 116 | chrome_dreadnought (boss), melee (79%) | 25.4% |
| triptych_monolith | 15 | 9/9 | 0 | 0 | 24.1 | 100 | chrome_dreadnought (boss), melee (82%) | 20.7% |
| polarized_prism | 17 | 9/9 | 0 | 0 | 24.5 | 106 | chrome_dreadnought (boss), melee (84%) | 19.0% |
| white_void | 19 | 9/9 | 0 | 0 | 13.6 | 81 | alabaster_coral (boss), melee (86%) | 13.9% |
| schematic_vellum | 21 | 9/9 | 0 | 0 | 16.9 | 88 | compass_vector (boss), melee (80%) | 15.4% |
| frost_monolith | 23 | 9/9 | 0 | 0 | 22.5 | 95 | ink_colossus (boss), melee (84%) | 12.9% |
| splintered_web | 24 | 9/9 | 0 | 0 | 13.7 | 80 | splintered_weaver (boss), melee (64%) | 10.4% |
| astrolabe_abyss | 25 | 9/9 | 0 | 0 | 15.8 | 75 | celestial_parallax (boss), melee (63%) | 11.8% |
| synaptic_cortex | 26 | 9/9 | 0 | 1 | 20.1 | 65 | cortex_node_zero (boss), melee (61%) | 10.0% |
| wet_room_finale | 30 | 9/9 | 0 | 0 | 2.6 | 106 | pale_sovereign (boss), shockwave (52%) | 4.9% |

| Zone | Repeat | Pairs | First (s) | Repeat (s) | Faster | Repeat under 60 s | Player level | Boss HP changed |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| splintered_web | 1 | 9 | 79.9 | 54.0 | 8/9 | 7/9 | 25 → 28 | 0/9 |
| astrolabe_abyss | 1 | 9 | 74.6 | 63.5 | 7/9 | 1/9 | 26 → 29 | 0/9 |
| synaptic_cortex | 1 | 9 | 64.6 | 59.9 | 4/9 | 5/9 | 27 → 29 | 0/9 |
| splintered_web | 2 | 9 | 79.9 | 45.4 | 8/9 | 6/9 | 25 → 30 | 0/9 |

### What changed since `53af6b4b`

- **Sodium Lightbox:** one death instead of four, and none from heat or burns. Overheating is no longer
  the largest source of damage there. This matches the matched trials of `sodium-heat-fairness` below.
- **Navigation timeouts:** one instead of 23. The bot gained several route repairs in between
  (Collex-6suc, Collex-3b5m). The last one is new: its search ignored the width of the body. The seed 11
  shotgun got stuck five times out of five on floor 3 of Sodium Lightbox, pushing at a gap 0.62 m wide with
  a body 0.8 m wide. The exit was reachable by a wide route. With the fix the same run cleared the Zone on
  its first try. The game rules did not change. `tests/unit/sim/autoplayNarrowGap.test.ts` covers it.
- **The remaining timeout:** seed 7 shotgun, Synaptic Cortex, floor 1. The bot switched between an enemy,
  a drop and a detour. On the rebuilt floor a wide route of about 120 steps led to that enemy. The second
  try cleared the Zone. Collex-8v99 tracks it.
- **Cyanotype Vault:** two deaths instead of none, both halberds against the Prussian Architect. Its median
  fight took 210 seconds, before 200. The level gap rule does not apply: the boss counts as level 9 against
  a level 7 character, and the rule starts at three levels. On the same game code with the old route search,
  the seed 23 halberd beat this boss on its first try. Nine runs cannot tell this from chance.
- **Corroded Noir and the finale:** the median boss fights grew from 86 to 129 seconds and from 68 to 106.
  The cause is not isolated. The base weapon damage is the same in both revisions; boss code, skills,
  loot and the bot all changed in between. The three runs at `4441a529` already had finale fights of 112 to 122 seconds.

Of 135 first-pass Zone bosses, 20 took longer than 180 seconds (12 before) and 10 less than 60 (14
before). Seven of the 20 were in Cyanotype Vault. The Pale Sovereign took 43.3 to 193.3 seconds. No
difficulty value was changed because of these runs.

## Three runs at `4441a529`, 23 December 2026

**Three of three runs finished at `4441a529`.** Seed 7 rifle, seed 11 shotgun and seed 23 halberd each
cleared all 15 Zones, four repeats and the Wet Room finale. This includes Sodium Lightbox, where the
shotgun and halberd characters had stopped before. The only death was in Corroded Noir.

| Run | Deaths | Navigation timeouts | Time in Zones | Sovereign fight |
|---|---:|---:|---:|---:|
| Seed 7, rifle | 1 | 0 | 353.8 min | 118 s |
| Seed 11, shotgun | 0 | 2 (Corroded Noir, Polarized Prism) | 494.8 min | 122 s |
| Seed 23, halberd | 0 | 1 (Sodium Lightbox) | 418.6 min | 112 s |

Three runs are too few to give a failure rate. Burns still cause the most damage in Sodium Lightbox
for the rifle and the halberd. The nine-run tables are the wider samples.

**Cave cover replay at `59ea43e0`.** One seed 7 rifle character completed all 15 Zones, four repeats and the Wet Room finale, with one Corroded Noir death and no navigation timeouts. The run took 355 minutes of simulated play, including a 164-second final boss fight. This confirms one complete route after the cover change. At `9e850eb0`, both targeted retries again failed in Sodium Lightbox. The seed 11 shotgun spent 40.0 simulated minutes there and the seed 23 halberd spent 25.5. Both entered at level 7, reached level 8, suffered five deaths and had zero timeouts there. Hazard burn led damage in both runs. These are targeted checks of known failures, so they stay outside the nine-run totals.

**Seven of nine runs finished at `b550374d`.** The seed 11 shotgun and seed 23
halberd characters each died five times in Sodium Lightbox. The other seven
cleared all 15 Zones, reached level 27, repeated four Zones to reach level 30
and defeated the Pale Sovereign. The median final boss time was 93 seconds.
These are mortal scripted runs. They establish that the route is finishable,
but the failure rate in Sector II remains a release concern.

| Revision | Finished | Zone attempts | Clears | Deaths | Navigation timeouts |
|---|---:|---:|---:|---:|---:|
| `53af6b4b` | 9/9 | 209 | 180 | 6 | 23 |
| `b550374d` | 7/9 | 169 | 146 | 18 | 5 |

Two early stops reduced the number of late encounters. Do not attribute
the whole reduction in timeouts to navigation changes. The seed 11 rifle run
was interrupted and replayed from the beginning at the same revision. All
13 previously completed rows matched exactly. These runs precede the correction
to overkill reporting at `4d5f478a`. Use the separate
[matched trials](equipment-scaling.md) for health and shield comparisons.

## What stopped the later runs

Of the 17 deaths in Sodium Lightbox, 14 were environmental burns, one was
overheating and two were attributed to the Monolith Arbiter. The remaining
campaign death was a melee attack in Corroded Noir. The heat sink could land
on an unreachable tile. After the placement repair in `859b48a1`, both
affected full-route replays still spent all five attempts in Sodium.

At 0.12 heat per step, an unprotected character on ordinary ground away
from the cooler reaches 100 heat in 834 steps (13.9 seconds). A local trial
lowered ambient heat to 0.06, which also enables passive cooling away from
vents and pools. Two saved outpost entries were played once per setting.
Restoring a save differs from carrying all transient state through the campaign.

| Entry | Current | Isolated trial |
|---|---|---|
| 11, shotgun | Died from a burn at 648 s | Died to a Slag Brute at 566 s |
| 23, halberd | Cleared in 1,500 s | Cleared in 1,927 s |

The trial did not improve the clear count. No heat value changed in the game.

The five navigation timeouts ended in Cyanotype Vault (a stationary combat
target), Sodium Lightbox (two pursuits), Synaptic Cortex (a drop across a
wall) and a repeat of Splintered Web (alternating between a drop and a
detour). `221aeb15` tracks progress toward each item separately. The bot can
leave a stalled approach, return from closer ground and still has to walk
within pickup range. The seed 7 Synaptic Cortex drop was reachable from
the recorded coordinates with a fresh route. The coordinates alone did
not reproduce the full campaign's navigation history.

At `221aeb15`, seed 7 rifle cleared Synaptic Cortex twice and finished
all 20 encounters without a death or navigation timeout. Seed 23 shotgun
had no timeout in the first four Zones but died five times in Sodium
Lightbox. That run never reached the old Splintered Web detour, so the
second route still lacks a full campaign confirmation.

## Seed 11 shotgun after the route correction

At `e56e7603`, the character cleared all 15 Zones, four repeats and
the finale in 25 attempts. Cyanotype Vault took one attempt. Sodium
Lightbox took five, with two burn deaths, one elite melee death and
one timeout. A second timeout occurred on a repeat of Astrolabe Abyss.
This one run does not replace the nine-run comparison.

The level 30 shotgun character reached the Sovereign with 1,031 HP,
392 armour and 474 shield. The boss fight lasted 43.7 seconds. Eight
rings and three sweeps connected, costing 37.9% of maximum health in
shield and zero HP. The old summary grouped these as melee. `9a63a41e`
corrects the attack labels. No balance value changed.

## Safe route replay

Revision `5326f755` lets the bot reconsider a previously stalled crossing
before walking through an active hazard. The two-row regression covers
a safe detour, a single safe crossing and a corridor with danger on both
sides. The same saved outpost starts produced the same deaths before
(`e56e7603`) and after the change. Seed 11 shotgun died from a burn at
31,198 steps. Seed 23 halberd died from overheating at 32,765 steps.
These single attempts do not establish a survival improvement.

## Earlier complete run

**All nine characters cleared every Zone and the finale.** Each reached level 27
after the 15 Zones, then played four repeat Zones to enter the finale at level 30.
Across 209 attempts there were 180 clears, six deaths and 23 navigation timeouts.
No single hit cost more than 34.4% of maximum health, rounded to one decimal place.

The simulation starts a new character, plays the prologue, shops, equips drops,
uses healing and goes through the gates. The player can die. A Zone gets at most
five tries. The script supplies story decisions and signatures, including chapter 15
and knowledge 90. It does not measure dialogue, reading time, visual clarity or
human skill. The separate invulnerable arena comparisons are excluded.

The first table counts all visits including repeats. Minutes are simulated time inside
Zones, including retries. A lost attempt reached the one-hour limit or spent three
minutes without landing a hit or entering a new floor. The second table excludes
repeat visits. It gives median total minutes per Zone and median seconds for defeated
Zone bosses, excluding floor bosses. Damage totals use fractions of maximum health at
the time of each hit. The final column excludes shield absorption.

Revision `53af6b4b` · 9 campaigns

| Seed | Weapon | Deaths | Lost | Repeats | Minutes | Result |
|---:|---|---:|---:|---:|---:|---|
| 11 | halberd | 1 | 1 | 4 | 440.3 | Finished |
| 11 | rifle | 0 | 3 | 4 | 355.5 | Finished |
| 11 | shotgun | 0 | 4 | 4 | 475.0 | Finished |
| 23 | halberd | 1 | 2 | 4 | 447.9 | Finished |
| 23 | rifle | 0 | 0 | 4 | 381.1 | Finished |
| 23 | shotgun | 3 | 3 | 4 | 512.8 | Finished |
| 7 | halberd | 0 | 1 | 4 | 418.4 | Finished |
| 7 | rifle | 1 | 3 | 4 | 355.8 | Finished |
| 7 | shotgun | 0 | 6 | 4 | 496.9 | Finished |

| Zone | Entry level | Cleared | Deaths | Lost | Minutes | Boss (s) | Most damage including shields | Largest HP hit |
|---|---|---:|---:|---:|---:|---:|---|---:|
| corroded_noir | 1 | 9/9 | 2 | 0 | 25.4 | 86 | rorschach_auditor (boss), melee (36%) | 27.8% |
| subdeck_media | 3 | 9/9 | 0 | 0 | 28.6 | 146 | deck05_sovereign (boss), melee (49%) | 33.3% |
| cyanotype_vault | 5 | 9/9 | 0 | 2 | 36.1 | 200 | prussian_architect (boss), melee (51%) | 34.4% |
| sodium_lightbox | 7 | 9/9 | 4 | 0 | 25.4 | 151 | overheating, hazard (45%) | 16.5% |
| ferrofluid_forge | 9 | 9/9 | 0 | 1 | 28.4 | 110 | copper_oxide_king (boss), melee (64%) | 23.5% |
| amber_dew | 11 | 9/9 | 0 | 0 | 41.4 | 104 | overheating, hazard (43%) | 19.8% |
| bloom_gallery | 13 | 9/9 | 0 | 0 | 19.2 | 148 | chrome_dreadnought (boss), melee (83%) | 20.9% |
| triptych_monolith | 15 | 9/9 | 0 | 0 | 23.6 | 108 | chrome_dreadnought (boss), melee (83%) | 16.3% |
| polarized_prism | 17 | 9/9 | 0 | 3 | 27.4 | 87 | chrome_dreadnought (boss), melee (79%) | 18.9% |
| white_void | 19 | 9/9 | 0 | 3 | 15.2 | 83 | alabaster_coral (boss), melee (84%) | 12.9% |
| schematic_vellum | 21 | 9/9 | 0 | 3 | 17.6 | 77 | compass_vector (boss), melee (77%) | 15.9% |
| frost_monolith | 23 | 9/9 | 0 | 6 | 22.7 | 77 | ink_colossus (boss), melee (84%) | 12.3% |
| splintered_web | 24 | 9/9 | 0 | 1 | 14.3 | 68 | splintered_weaver (boss), melee (62%) | 6.3% |
| astrolabe_abyss | 25 | 9/9 | 0 | 0 | 17.7 | 72 | celestial_parallax (boss), melee (66%) | 9.7% |
| synaptic_cortex | 26 | 9/9 | 0 | 3 | 21.7 | 69 | cortex_node_zero (boss), melee (58%) | 9.0% |
| wet_room_finale | 30 | 9/9 | 0 | 0 | 2.0 | 68 | pale_sovereign (boss), melee (94%) | 0.3% |

## Heat in Sodium Lightbox, 24 December 2026

Nine matched single attempts (level 7, three chassis with level 5 gear, seeds 7, 11 and 23), before and
after the change `sodium-heat-fairness`:

| | Before | After |
|---|---:|---:|
| Deaths | 5 | 0 |
| Clears | 4 | 6 |
| Script stuck on seed 23, floor 3 | 0 | 3 |
| Time overheated | 98% | 19% |
| Health lost to heat and its burns, per minute | 319% | 47% |
| Clear time, minutes | 19.0 to 24.4 | 20.0 to 29.5 |

Cooling away from pools and vents alone kept five deaths and 87% of the time overheated: a rig that had
overheated once never recovered. Letting it recover there made the difference. The seed 23 runs used to die
on floor 1; now the script reaches floor 3 and swings between an enemy and a hazard it avoids.

## What still needs attention

- At `2ecac6af` both seed 23 rifle and halberd runs died five times in Amber Dew.
  In the first floor replay the bot alternated between two enemies across a wall.
  It now stays with a target after repeated reversals without progress. Both runs
  cleared on their first attempt. No damage or enemy tuning changed.
- Four of the six deaths were burns in Sodium Lightbox. The other two were melee
  deaths in Corroded Noir. The 23 navigation timeouts ended with a nearby hostile
  (15), distant hostile (1), backtrack (1) or drop (6). These are the bot's last
  actions. Collex-6suc and Collex-3b5m track the causes.
- Of 135 first-pass Zone bosses, 109 fell within 60–180 seconds, 12 took longer
  and 14 took less time. Six of nine Cyanotype Vault fights exceeded 180 seconds.
  On repeats 25 of 36 fell in under a minute. Collex-11yk and Collex-kkv5 track
  the two timing questions. The range is a screening threshold. The owner previously
  accepted some shorter fights in the separate scripted test.
- The Pale Sovereign took 36.9–199.6 seconds. Three fights fell below 60 seconds
  and one exceeded 180. See [finale survival](finale-survival.md) and Collex-vofx.
  Phase timing needs a separate review before any balance changes.

## Long first clears

For the 12 first clears over three minutes, the table below compares each
campaign fight with two isolated replays on 23 December 2026. Both use the recorded
character level, boss level, maximum health and worn gear. In the last column
only the weapon changes to the one worn for the next Zone boss. It can include
later calibration, affixes and sockets. This is a sensitivity test. It does
not assume the later weapon was available or equippable on the first visit.

The arena uses a damage-proof player, skills and a short starting distance.
It excludes the journey and cannot measure survival. First contact and first
HP loss are simulation steps at 60 Hz. Immunity counts steps that began with
boss phase protection active. Earlier arena columns could reroll the boss level
and health on the first step. Discard those columns when using older records.
Sector I used to save an empty Zone ID in this fixture. Those replays
defaulted to Corroded Noir choreography. The updated table restores the
Zone from the campaign row. The campaign figures above come from live
fights and are unaffected.

| Seed | Weapon | Zone | Campaign (s) | Arena (s) | First hit | First HP loss | Immunity (s) | Later weapon (s) |
|---:|---|---|---:|---:|---:|---:|---:|---:|
| 11 | halberd | cyanotype_vault | 279.1 | 310.9 | 13 | 13 | 1.6 | 219.6 |
| 11 | halberd | bloom_gallery | 221.9 | 199.4 | 13 | 13 | 1.6 | 66.4 |
| 11 | shotgun | corroded_noir | 216.8 | 132.4 | 8 | 8 | 1.6 | 65.3 |
| 11 | shotgun | cyanotype_vault | 287.6 | 369.0 | 8 | 8 | 1.6 | 229.9 |
| 23 | halberd | cyanotype_vault | 246.5 | 299.0 | 13 | 13 | 1.6 | 220.2 |
| 23 | halberd | bloom_gallery | 213.8 | 150.2 | 13 | 13 | 1.6 | 98.0 |
| 23 | rifle | cyanotype_vault | 200.2 | 270.3 | 15 | 15 | 1.6 | 182.8 |
| 23 | rifle | sodium_lightbox | 180.2 | 159.5 | 14 | 14 | 1.6 | 117.0 |
| 23 | shotgun | cyanotype_vault | 286.1 | 302.9 | 8 | 8 | 1.6 | 168.4 |
| 7 | halberd | cyanotype_vault | 197.3 | 259.4 | 13 | 13 | 1.6 | 250.5 |
| 7 | rifle | sodium_lightbox | 211.1 | 173.1 | 15 | 15 | 1.6 | 147.8 |
| 7 | shotgun | subdeck_media | 181.8 | 172.3 | 8 | 8 | 1.6 | 77.8 |

All six long Cyanotype Vault fights still exceeded three minutes in the
arena. First contact took at most a quarter of a second and phase protection
accounted for about 1.6 seconds. With the next weapon five of six still ran
long. All six characters were level 7 against a level 12 boss with 34,559 HP.
Review that encounter and the level gap before increasing drop rates across
the campaign. The later weapon shortened all 12 replays. In Bloom Gallery
the seed 11 halberd time fell from 199.4 to 66.4 seconds. The other five
non-Vault cases already finished inside three minutes with their original
weapon in the arena. The difference includes positioning, other enemies and
player safety. It does not isolate approach time in a live Zone.

## Repeat boss fights

In 31 of 36 pairs, the same character beat the boss faster on a repeat visit.
All 36 repeats started the boss fight at a higher player level with the same
boss maximum health. The clearest difference was the second return to Splintered
Web, where the median fell from 68.1 to 35.2 seconds.

Each row pairs a repeat clear with that character's original clear. Times and
player levels are medians at each visit. The second Splintered Web repeat uses
the original nine fights again. Failed attempts and floor bosses are excluded.

| Zone | Repeat | Pairs | First (s) | Repeat (s) | Faster | Repeat under 60 s | Player level | Boss HP changed |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| splintered_web | 1 | 9 | 68.1 | 52.6 | 6/9 | 5/9 | 25 → 28 | 0/9 |
| astrolabe_abyss | 1 | 9 | 71.6 | 45.5 | 9/9 | 6/9 | 26 → 29 | 0/9 |
| synaptic_cortex | 1 | 9 | 68.8 | 54.7 | 7/9 | 6/9 | 27 → 29 | 0/9 |
| splintered_web | 2 | 9 | 68.1 | 35.2 | 9/9 | 8/9 | 25 → 30 | 0/9 |

The equipped weapon was unchanged in 15 pairs, including calibration and
affixes. Eleven of those repeats were faster. The other gear, skills and routes
could still change. These runs cannot attribute the difference to level alone.

Of the 14 first clears under a minute, eight were in Sector V, four in Sector IV
and two in Sector II. The two Foundry cases were shotguns in Ferrofluid Forge
and Amber Dew. A general increase in boss health would also lengthen the 12
first clears already over three minutes. Keep current tuning and review the
required repeat route separately from first-pass difficulty.

## Reproduce the comparison

Use a clean checkout of the measured revision. Each invocation writes a JSON file
and a Markdown report. Run the summary command with the current reporting tool
against the recorded JSON files. It rejects mixed revisions, duplicate seed and weapon pairs,
unfinished records and runs that claim success without clearing the finale.

```bash
export CAMPAIGN_COMMIT="$(git rev-parse --short HEAD)"
export CAMPAIGN_OUT="$PWD/test-results/campaign/$CAMPAIGN_COMMIT"
for seed in 7 11 23; do
  for weapon in halberd rifle shotgun; do
    CAMPAIGN_RUN="$seed:$weapon" npx vitest run tests/unit/playthrough/campaign/campaign.measure.test.ts || exit 1
  done
done
node tests/unit/playthrough/campaign/batch.ts "$CAMPAIGN_OUT"/*.json
```


To repeat the isolated comparisons, run this from the checkout containing
the corrected measurement code with the same JSON directory.

```bash
CAMPAIGN_REPLAY="$CAMPAIGN_OUT" npm test -- longFights.measure --silent=false
```
