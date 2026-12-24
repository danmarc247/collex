# Equipment and encounter measurements

## Latest decision · keep the current tuning

The Sovereign was hitting the player. Shield recovery covered almost
all the damage. There was also a separate warning bug. The rotating beam
dealt damage and rendered on both sides, but the shared danger query saw
an empty line. `40d429c3` publishes the full diameter. This changes how
the bot reacts without changing human damage, timing or gear.

The table repeats the three matched finale saves after that fix. Each
cell shows current → isolated trial. Damage is cumulative in units of
maximum HP, including damage subsequently healed or absorbed by
replenished shields. Times and damage are medians. Each attempt starts
fresh, with no retries. A timeout is a 600-second limit.

| Loadout | Wins / deaths / timeouts | Seconds | Health | Shield |
|---|---|---:|---:|---:|
| Empty | 0/0/3 → 0/1/2 | 600 → 600 | 1.32 → 3.39 | 4.55 → 0.86 |
| Ten levels old | 0/0/3 → 0/2/1 | 600 → 415 | 3.83 → 5.21 | 3.80 → 1.57 |
| Earned | 3/0/0 → 3/0/0 | 121 → 133 | 0.00 → 2.02 | 0.86 → 0.60 |
| Earned, ignoring marks | 3/0/0 → 3/0/0 | 119 → 129 | 0.00 → 2.81 | 1.32 → 0.62 |

The [trial curves](../../openspec/changes/archive/2026-12-24-equipment-and-encounter-scaling/design.md)
increased damage taken, but all three equipped characters still won while
ignoring marks. The rifle clear grew from 245 to 273 seconds. Across
the 15 first-clear Zone bosses, the reacting shotgun won all 15 and the
mark-blind shotgun lost only in Corroded Noir. Ignoring marks cost
2.46 health bars at Frost Monolith against 2.02 in the finale. These
values still miss the goal of a clearly hardest finale.

In the level 30 Zone arena all three empty characters died and all
three equipped characters won. Empty characters still cleared the pack
and elite in median times of 15 and 35 seconds, compared with 0.67 and
0.23 seconds equipped. No gear gate was added. These scripted runs
cannot establish human difficulty or rule out a skilled unarmed clear.
The remaining sections record the earlier experiments.

## Where power comes from

The empty-hand columns include level passives. The starter column uses the
first grade of rifle at level 1, with other slots empty. Seed 7, reference
scene, no consumable effects. DPS is the sheet estimate before contact,
movement, enemy armour or skill damage.

| Level | Empty HP | Armour | Unlocked passives | Empty DPS | Starter rifle DPS |
|---:|---:|---:|---:|---:|---:|
| 1 | 100 | 0 | 0 | 16.42 | 49.83 |
| 10 | 214 | 18 | 4 | 31.07 | 94.28 |
| 20 | 354 | 36 | 8 | 54.62 | 165.75 |
| 27 | 438 | 36 | 8 | 66.76 | 202.58 |
| 30 | 474 | 36 | 8 | 71.96 | 218.37 |

The unarmed fallback is half the baton base. Weapon damage gains 8% of
base per level. Calibration adds 6% per rank to base damage, armour and
retention. The controlled rifle test removes calibration, adds flat damage,
changes a mounted lens by 10 armour and removes the chest piece. Each
corresponding live value changes and matches the preview. Critical chance
caps at 100% and cooldown reduction at 80%. The empty sheet stayed at 12%
critical chance at every sampled level.

Enemy raw damage grows by 12% of base per level. Armour then multiplies
damage by 100 / (100 + armour) before other protection. Reinforced Bulkhead
can restore 30 shield per second after 15 stationary ticks or in cover.
Kinetic Siphon restores 3 HP and 6 shield on a critical hit and twice that
on a kill. Both unlock through levels alone. The earned loadouts had 292
to 489 armour and 1,104 to 1,903 HP. The real campaign and isolated fights
use granted skills. The separate weapon-only arena in the
[campaign report](campaign-survival.md) measures
timing with incoming damage disabled and provides no survival evidence.

## What protects against Foundry heat

At `22ba8a62`, the ailment code reads burn, poison and shock resistance,
but none of these fields belongs to the ordinary item stat list. The
ailment unit test injects them directly. A successful resistance test
therefore says nothing about whether an item can supply the stat.
The separate Outpost II calibration provides real heat resistance.

Two saved entries replayed once per condition. Both spent one step at
the hub before entering Sodium Lightbox. The shielded character bought
two stock upgrades and a tier III calibration through normal commands
for 545 Scrip total. The shield started with 7,200 steps (120 seconds)
and 65% thermal resistance. The control spent the same step without
buying anything. Both started from the same save for each seed.

| Entry | Control | With tier III shield |
|---|---|---|
| 11, shotgun | Burn death, floor 2, 1,314 s | Burn death, floor 2, 605 s |
| 23, halberd | Clear, 1,561 s | Clear, 1,622 s |

A shorter attempt does not establish that buying protection caused
a death. The action changes subsequent combat and movement. These
saves show no clear-rate improvement. The earlier immediate-departure
[route comparison](campaign-survival.md) used a different starting tick.

## Limits

The script sees ordinary telegraph events after 12 simulation ticks. It
can inspect active boss telegraphs directly. Ignoring marks disables both
responses while preserving movement, aiming, projectile avoidance and
healing. This does not represent an immobile player or measure human skill.
The combat cap exempts higher-level attackers. The late Zone fixture rolls
a level 33 boss against a level 30 character. The earlier unarmed trial
reported 109% of maximum HP on a blow because it included overkill. The
recorder now measures actual HP removed while the death recap retains the
full blow. A trial with potentially lethal single hits needs further review.

## Matched trials on 23 December 2026

At `4d5f478a`, run `SCALING_INPUT=<campaign-directory> npm test -- scaling/scaling.measure --silent=false`
with the seed 7 shotgun, 11 halberd and 23 rifle records from `53af6b4b`.
Compare the same equipment and seeds in the isolated trial. Each row has
three fresh attempts per version and no retries. Old means a level 20
grade 2 set. Empty means every equipment slot is empty. Earned uses the
equipment worn at the finale. Neither loot nor a gear swap can improve a
character during a trial. Players start with three stims. The Zone arena
uses Synaptic Cortex choreography at player level 30. The finale includes
operatives, ends at the exposed core and excludes the ending conversation.

The columns show current → isolated. The three counts give wins, deaths and
timeouts in that order. Time is median elapsed seconds including losses.
HP and shield are separate median cumulative amounts in multiples of
maximum HP. Healing and repeated shield charges let them exceed one.
Damage dealt sums enemy hit events and can include excess damage.

| Fight and gear | W/D/T | Seconds | HP | Shield | Damage dealt |
|---|---|---:|---:|---:|---:|
| Pack, empty | 3/0/0 → 3/0/0 | 14.83 → 14.83 | 0 → 0 | 0 → 0 | 878 → 878 |
| Pack, old | 3/0/0 → 3/0/0 | 2.65 → 2.65 | 0 → 0 | 0 → 0 | 4,750 → 4,750 |
| Pack, earned | 3/0/0 → 3/0/0 | 0.67 → 0.67 | 0 → 0 | 0 → 0 | 6,183 → 6,183 |
| Elites, empty | 3/0/0 → 3/0/0 | 31.80 → 32.15 | 0.03 → 0.04 | 0.04 → 0.04 | 2,380 → 2,380 |
| Elites, old | 3/0/0 → 3/0/0 | 0.93 → 0.93 | 0 → 0 | 0 → 0 | 4,623 → 4,623 |
| Elites, earned | 3/0/0 → 3/0/0 | 0.23 → 0.23 | 0 → 0 | 0 → 0 | 6,970 → 6,970 |
| Zone boss, empty | 0/3/0 → 0/3/0 | 272 → 38 | 3.19 → 2.44 | 4.31 → 0.54 | 10,429 → 1,442 |
| Zone boss, old | 1/0/2 → 0/3/0 | 300 → 223 | 0.71 → 4.73 | 3.01 → 1.86 | 278,836 → 230,755 |
| Zone boss, earned | 3/0/0 → 3/0/0 | 45 → 46 | 0 → 0.28 | 0.29 → 0.32 | 296,961 → 303,975 |
| Zone boss, earned ignoring marks | 3/0/0 → 3/0/0 | 41 → 44 | 0.12 → 3.05 | 0.81 → 0.69 | 305,496 → 299,118 |
| Finale, empty | 0/0/3 → 0/2/1 | 600 → 200 | 1.32 → 2.78 | 4.55 → 0.50 | 115,506 → 48,232 |
| Finale, old | 0/0/3 → 0/3/0 | 600 → 302 | 3.83 → 4.34 | 3.80 → 1.38 | 806,652 → 633,394 |
| Finale, earned | 3/0/0 → 3/0/0 | 118 → 130 | 0 → 3.15 | 0.87 → 1.40 | 1,077,847 → 1,074,706 |
| Finale, earned ignoring marks | 3/0/0 → 3/0/0 | 119 → 124 | 0 → 4.52 | 1.32 → 1.82 | 1,070,341 → 1,075,212 |

Rings and lasers ran in every earned finale. The baseline recorded contact
on 17 of 18, 27 of 27 and 47 of 57 specials. Armour and replenishing shields
absorbed the pressure. Ignoring marks increased shield damage with no median
HP loss. In the trial, ignoring marks was expensive but still viable. The
rifle took 241 seconds. The empty character still cleared all short packs
and elites. These results rule out shipping this trial unchanged. No
candidate tuning is included in the live game.

## First-clear warning comparison

Run `SCALING_ROUTE=<7-shotgun.json> npm test -- scaling/route.measure --silent=false`
with the seed 7 shotgun campaign from `53af6b4b`. This small comparison
replays first-clear gear, character level, boss level and boss HP in a
reference arena, including the Cobalt Leviathan at Amber Dew. It omits
travel, floor hazards and floor-specific damage multipliers. The finale
runs in its own scene. Each pair shows current → isolated. HP and shield
are cumulative shares of maximum HP. Each cell represents one attempt
without a retry. The mark-blind player died in Corroded Noir on both
versions and in Cyanotype Vault on the trial. All other fights ended in
victory. Shorter fights can reflect extra attacks made while ignoring danger.

| Zone | Seconds reacting | HP reacting | Shield reacting | HP ignoring marks | Shield ignoring marks |
|---|---:|---:|---:|---:|---:|
| corroded_noir | 60 → 60 | 0.16 → 0.16 | 1.24 → 1.24 | 3.13 → 3.13 | 7.01 → 7.01 |
| subdeck_media | 167 → 167 | 0.64 → 0.64 | 2.03 → 2.03 | 4.79 → 4.79 | 8.64 → 8.64 |
| cyanotype_vault | 220 → 236 | 0.00 → 0.68 | 3.76 → 5.16 | 2.69 → 4.93 | 10.31 → 10.19 |
| sodium_lightbox | 207 → 205 | 0.00 → 0.01 | 1.91 → 2.33 | 0.16 → 0.93 | 5.20 → 5.68 |
| ferrofluid_forge | 100 → 104 | 0.00 → 1.48 | 3.00 → 3.86 | 0.75 → 2.48 | 4.06 → 3.88 |
| amber_dew | 79 → 101 | 0.12 → 1.36 | 2.36 → 2.76 | 0.94 → 2.86 | 2.78 → 2.41 |
| bloom_gallery | 76 → 64 | 0.00 → 0.00 | 0.70 → 1.08 | 0.17 → 3.38 | 2.57 → 2.28 |
| triptych_monolith | 65 → 70 | 0.00 → 0.02 | 0.32 → 0.36 | 0.07 → 2.28 | 1.40 → 1.43 |
| polarized_prism | 65 → 78 | 0.04 → 0.30 | 0.41 → 1.38 | 0.73 → 4.43 | 1.82 → 1.46 |
| white_void | 87 → 86 | 0.02 → 1.67 | 1.16 → 1.14 | 0.23 → 2.89 | 1.33 → 1.18 |
| schematic_vellum | 101 → 114 | 0.01 → 0.53 | 0.70 → 1.02 | 0.69 → 3.86 | 1.21 → 1.07 |
| frost_monolith | 92 → 108 | 0.00 → 0.71 | 0.64 → 1.32 | 0.22 → 5.14 | 1.80 → 1.45 |
| splintered_web | 62 → 69 | 0.00 → 0.02 | 0.30 → 0.75 | 0.10 → 1.63 | 0.81 → 1.18 |
| astrolabe_abyss | 85 → 85 | 0.00 → 0.00 | 0.28 → 0.77 | 0.12 → 2.89 | 1.09 → 1.25 |
| synaptic_cortex | 58 → 59 | 0.00 → 0.09 | 0.44 → 0.92 | 0.09 → 2.73 | 0.93 → 1.20 |
| wet_room_finale | 118 → 120 | 0.00 → 0.62 | 0.45 → 1.40 | 0.00 → 1.22 | 0.76 → 1.82 |

The trial misses the difficulty goal. Ignoring warnings costs 5.14 health
bars in Frost Monolith and 1.22 in the finale. Cyanotype Vault is already
long and becomes longer. A global increase alone cannot make the finale
the hardest fight. Retain the current game while evaluating a narrower
change to late attacks and shield replenishment.
