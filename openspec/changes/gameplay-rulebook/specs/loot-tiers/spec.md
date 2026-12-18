## ADDED Requirements

### Requirement: Six tiers and their shape
Every item SHALL have one of six tiers with a fixed name, colour, affix count, affix groups, base-stat multiplier, scrap yield and value. Tier SHALL never be shown by colour alone: the tier name or a shape SHALL accompany it.

| Tier | Name | Colour | Affixes | Forced affix groups | Base multiplier | Sockets | Value at level 1, plain | Scrap (Tape & Bolts) at level 1 |
|---|---|---|---|---|---|---|---|---|
| 1 | Issue Gear | grey `#c8c8c8` | 1 to 2 | flat only | 1.00 | none | 8 | 2 |
| 2 | Field-Modified | blue `#4a90ff` | 2 | one conditional, one flat or plain | 1.08 | none | 20 | 3 |
| 3 | Contraband | yellow `#f2d03c` | 3 to 4 | one refund (leech or cooldown), rest any up to tier 3 | 1.18 | none | 60 | 6 |
| 4 | Auteur Relic | orange `#ff8a1f` | 2 | none, plus one relic rule rewrite | 1.30 | none | 220 | 13 |
| 5 | Director's Cut | crimson `#dc143c` | 4 | one refund, rest any | 1.45 | lens and cue | 600 | 22 |
| 6 | Unredacted | prismatic `#e8e8ff` | 4 to 5 | one refund, 1 to 2 paradox, rest any | 1.60 | lens and cue | 1500 | 38 |

Affix groups: flat (damage, armour, move speed), plain (damage percent, crit chance, crit damage, attack speed, retention, caffeine, dodge distance, detection, splatter, scrip find, stagger), conditional (crit versus staggered, damage versus elites, crit damage while still, armour in paint, move speed after a dodge), refund (leech, dodge cooldown refund), paradox (tier 6 only). An item SHALL never carry the same affix twice. Affixes SHALL be limited to the item kinds and weapon classes in the affix table.

Affix roll range at item level L: the base range times (1 plus the affix's growth per level times (L minus 1)), rounded, at least 1. Example ranges at level 1 / 10 / 20: Flat damage 2 to 5 / up to 12 / up to 19; Damage percent 5 to 12 / up to 15 / up to 19; Crit chance 3 to 8; Retention 8 to 20; Leech 1 to 3.

Value formula: tier value times (1 plus 0.2 times (L minus 1)) times (1 plus 0.12 per affix) times (1 plus 0.1 per calibration level), rounded, at least 1. Gems are worth 0.7 of the tier-3 value. The prop brick is worth 0.

#### Scenario: Tier 1 has flat affixes only
- **WHEN** 200 tier 1 items are generated
- **THEN** every item has 1 or 2 affixes and each is a flat affix

#### Scenario: Tier 2 has a conditional
- **WHEN** 200 tier 2 items are generated
- **THEN** each has exactly 2 affixes and exactly one is conditional

#### Scenario: Tier 3 has a refund
- **WHEN** 200 tier 3 items are generated
- **THEN** each has 3 or 4 affixes and at least one is leech or cooldown refund

#### Scenario: Tiers 5 and 6 have sockets
- **WHEN** tier 5 and tier 6 items are generated
- **THEN** each has a sockets object with an empty lens and an empty cue, and tiers 1 to 4 have none

#### Scenario: Tier is not colour alone
- **WHEN** an item is shown in the bag, a tooltip or a drop label
- **THEN** its tier name is in the text

### Requirement: Tier weights by level, source and Friction
The tier of a drop SHALL be rolled by weight. Base weights SHALL be 60, 28, 9, 2.5, 0.8 and 0 for tiers 1 to 6. The tier 1 weight SHALL be multiplied by the larger of 0.3 and 1 minus 0.02 times (level minus 1), so the tier 1 share falls with level and stops falling at level 36. The tier 6 weight SHALL be 0.06 per point of Friction (zero at Friction 0). Elite drops SHALL multiply the weights by 0.4, 1, 2, 3, 4 and 2. Drops of a boss (the Understudy) SHALL also multiply the weights by 0, 0.5, 3, 8, 10 and 3 (the boss flag of the drop context), on top of the elite multipliers.

Worked weights (weights, then percent):

| Source | T1 | T2 | T3 | T4 | T5 | T6 | Total | Percent T1 / T2 / T3 / T4 / T5 / T6 |
|---|---|---|---|---|---|---|---|---|
| Level 1, Friction 0 | 60 | 28 | 9 | 2.5 | 0.8 | 0 | 100.3 | 59.8 / 27.9 / 9.0 / 2.5 / 0.8 / 0.0 |
| Level 10, Friction 0 | 49.2 | 28 | 9 | 2.5 | 0.8 | 0 | 89.5 | 55.0 / 31.3 / 10.1 / 2.8 / 0.9 / 0.0 |
| Level 20, Friction 0 | 37.2 | 28 | 9 | 2.5 | 0.8 | 0 | 77.5 | 48.0 / 36.1 / 11.6 / 3.2 / 1.0 / 0.0 |
| Level 35, Friction 0 | 19.2 | 28 | 9 | 2.5 | 0.8 | 0 | 59.5 | 32.3 / 47.1 / 15.1 / 4.2 / 1.3 / 0.0 |
| Level 50, Friction 0 | 18.0 (floor) | 28 | 9 | 2.5 | 0.8 | 0 | 58.3 | 30.9 / 48.0 / 15.4 / 4.3 / 1.4 / 0.0 |
| Level 1, Friction 100 | 60 | 28 | 9 | 2.5 | 0.8 | 6.0 | 106.3 | 56.4 / 26.3 / 8.5 / 2.4 / 0.8 / 5.6 |
| Level 10, Friction 50 | 49.2 | 28 | 9 | 2.5 | 0.8 | 3.0 | 92.5 | 53.2 / 30.3 / 9.7 / 2.7 / 0.9 / 3.2 |
| Level 10, Friction 100 | 49.2 | 28 | 9 | 2.5 | 0.8 | 6.0 | 95.5 | 51.5 / 29.3 / 9.4 / 2.6 / 0.8 / 6.3 |
| Elite, level 1, Friction 0 | 24 | 28 | 18 | 7.5 | 3.2 | 0 | 80.7 | 29.7 / 34.7 / 22.3 / 9.3 / 4.0 / 0.0 |
| Elite, level 3, Friction 20 | 23.04 | 28 | 18 | 7.5 | 3.2 | 2.4 | 82.1 | 28.0 / 34.1 / 21.9 / 9.1 / 3.9 / 2.9 |
| Elite, level 10, Friction 50 | 19.68 | 28 | 18 | 7.5 | 3.2 | 6.0 | 82.4 | 23.9 / 34.0 / 21.8 / 9.1 / 3.9 / 7.3 |
| Elite, level 10, Friction 100 | 19.68 | 28 | 18 | 7.5 | 3.2 | 12.0 | 88.4 | 22.3 / 31.7 / 20.4 / 8.5 / 3.6 / 13.6 |

#### Scenario: Tier 6 needs Friction
- **WHEN** 10000 drops are rolled at Friction 0
- **THEN** none is tier 6

#### Scenario: Tier 6 share at Friction 100
- **WHEN** 10000 non-elite tiers are rolled at level 1 and Friction 100
- **THEN** about 564 are tier 6 (5.6 percent), within 5 sigma

#### Scenario: Level shifts weight off tier 1
- **WHEN** the weights for level 20 and Friction 0 are computed
- **THEN** the tier 1 weight is 37.2 and the others are unchanged

#### Scenario: Floor of 30 percent
- **WHEN** the weights for level 80 are computed
- **THEN** the tier 1 weight is 18.0

#### Scenario: Elite mix
- **WHEN** the weights for an elite at level 1 and Friction 0 are computed
- **THEN** they are 24, 28, 18, 7.5, 3.2 and 0

#### Scenario: Boss multipliers act on boss drops
- **WHEN** the elite foundry boss dies
- **THEN** its tier weights are those of an elite times the boss multipliers, so it never drops tier 1

### Requirement: Drop tables per enemy kind
A slain enemy SHALL always drop Scrip and SHALL roll for an item, a stim and Tape & Bolts by the kind's table. Elites SHALL always drop an item and gain bonuses. Scrip SHALL be a uniform roll between the kind's low and high plus one, times (1 plus 0.2 times (level minus 1)), times 2.5 for elites, times (1 plus the Scrip-found stat), rounded down, at least 1. Tape SHALL be round(1 plus 0.5 times level) times 2 for elites. The heretic and no other kind SHALL roll the item tier twice and keep the better.

| Kind | Scrip (level 1) | Item chance | Stim chance | Tape chance | Tier rolls |
|---|---|---|---|---|---|
| Stand-in | 2 to 5 | 8 percent | 3 percent | 5 percent | 1 |
| Drone | 3 to 7 | 12 percent | 4 percent | 12 percent | 1 |
| Enforcer | 5 to 10 | 20 percent | 6 percent | 10 percent | 1 |
| Heretic | 4 to 9 | 30 percent | 6 percent | 8 percent | 2 (best of two) |
| Runner | 2 to 6 | 10 percent | 5 percent | 6 percent | 1 |
| Understudy | 6 to 12 | 25 percent | 8 percent | 10 percent | 1 |

Elite adjustments: Scrip times 2.5, item chance 100 percent, stim chance plus 15 points, Tape chance plus 30 points and Tape amount times 2.

Worked drops (Scrip range after scaling, item chance, stim, tape and tape amount):

| Case | Scrip | Item | Stim | Tape (amount) |
|---|---|---|---|---|
| Stand-in, level 1, Compliance 0 | 2 to 5 | 8.0 percent | 3 percent | 5 percent (2) |
| Stand-in, level 3, Compliance 100 | 2 to 8 | 12.0 percent | 3 percent | 5 percent (3) |
| Elite stand-in, level 3 | 7 to 20 | 100 percent | 18 percent | 35 percent (5) |
| Runner, level 3, Compliance 100 | 2 to 9 | 15.0 percent | 5 percent | 6 percent (3) |
| Drone, level 1 | 3 to 7 | 12.0 percent | 4 percent | 12 percent (2) |
| Enforcer, level 1 | 5 to 10 | 20.0 percent | 6 percent | 10 percent (2) |
| Heretic, level 3, Compliance 100 | 5 to 13 | 45.0 percent | 6 percent | 8 percent (3) |
| Elite enforcer, level 3 | 17 to 38 | 100 percent | 21 percent | 40 percent (5) |
| Understudy (elite), level 3 | 21 to 45 | 100 percent | 23 percent | 40 percent (5) |

Expected yield of 100 level 1 stand-ins at Compliance 0: about 350 Scrip, 8 items, 3 stims and 5 Tape drops of 2.

Heretic tier roll, level 1, Friction 0: best of two gives 35.8 / 41.2 / 16.6 / 4.9 / 1.6 percent for tiers 1 to 5, against 59.8 / 27.9 / 9.0 / 2.5 / 0.8 for a single roll.

#### Scenario: Scrip always drops
- **WHEN** 100 enemies of any kind die
- **THEN** each leaves at least one scrip drop of at least 1

#### Scenario: Stand-in item rate
- **WHEN** 20000 level 1 stand-ins die at Compliance 0
- **THEN** about 1600 item drops appear (8 percent), within 5 sigma

#### Scenario: Elite always drops an item
- **WHEN** 100 elites of any kind die
- **THEN** every one leaves at least one item drop

#### Scenario: Heretic rolls twice
- **WHEN** 20000 heretic tiers are rolled at level 1
- **THEN** about 1.6 percent are tier 5, double the single-roll share

#### Scenario: Scrip scaling
- **WHEN** a level 3 elite stand-in dies with Scrip found +10 percent
- **THEN** its Scrip is between 7 and 23

#### Scenario: Items carry the enemy's level
- **WHEN** a level 8 enemy drops an item
- **THEN** the item's level is 8

### Requirement: Compliance boosts item chance
The item chance of a non-elite drop SHALL be multiplied by 1 plus Compliance divided by 200, capped at 100 percent.

| Compliance | Multiplier | Stand-in item chance | Heretic item chance |
|---|---|---|---|
| 0 | 1.000 | 8.0 percent | 30.0 percent |
| 25 | 1.125 | 9.0 percent | 33.8 percent |
| 50 | 1.250 | 10.0 percent | 37.5 percent |
| 100 | 1.500 | 12.0 percent | 45.0 percent |

#### Scenario: Compliance 100 raises the rate
- **WHEN** 20000 level 1 stand-ins die at Compliance 100
- **THEN** about 2400 item drops appear (12 percent)

#### Scenario: Cap at certainty
- **WHEN** the base chance times the multiplier exceeds 1
- **THEN** the chance is 1

#### Scenario: Elites unaffected
- **WHEN** an elite dies at Compliance 0 and at Compliance 100
- **THEN** both drop an item with probability 1

### Requirement: Item kinds, bases and exotics
A random item SHALL pick its kind by weight: weapon 30, head 14, chest 16, gloves 12, boots 14, lanyard 14 (out of 100). A weapon SHALL pick its class evenly among halberd, baton, shotgun and rifle; the Prop-Tool class SHALL join with weight 0.5 only at tiers 5 and 6 or from the Vending Machine. A tier 4 item SHALL be a named relic of its slot with one rule rewrite.

| Base | Kind | Level 1 base stats |
|---|---|---|
| Rebar Halberd | weapon, halberd | damage 24, attack speed -25, splatter 10 |
| Conduit Halberd | weapon, halberd | damage 27, attack speed -30, splatter 5 |
| Boom-Pole Halberd | weapon, halberd | damage 22, attack speed -20, splatter 15 |
| Shock Baton | weapon, baton | damage 9, attack speed 20, stagger 25 |
| Taped Shocker | weapon, baton | damage 8, attack speed 25, stagger 30 |
| Cable Truncheon | weapon, baton | damage 10, attack speed 15, stagger 20 |
| Pneumatic Shotgun | weapon, shotgun | damage 14, stagger 15 |
| Slurry Canister Gun | weapon, shotgun | damage 12, stagger 20, splatter 15 |
| Telephoto Rifle | weapon, rifle | damage 32, attack speed -35, standing crit 40 |
| Long-Lens Rifle | weapon, rifle | damage 36, attack speed -40, standing crit 50 |
| Leaking Floodlight, Rigged Megaphone | weapon, Prop-Tool (exotic) | damage 11 and 13 |
| Plastic Visor, Ranging Optic, Safety Goggles | head | armour 3, 2, 4 |
| Utility Coat, Kevlar Rig, Hi-Vis Vest | chest | armour 8, 12, 5 and retention 20, 10, 35 |
| Work Grips, Rigging Gloves, Foam Mitts | gloves | armour 2, 3, 1 |
| Rubber Treads, Steel-Toe Treads, Slurry Waders | boots | armour 3, 5, 4 |
| Visitor Pass, Press Credentials, Unpaid Intern Badge | lanyard | armour 1; retention 15; retention 10 and caffeine 5 |

Tier 4 relics carry Cardboard Decoy (dodge leaves a decoy for 2 s) or Static Debt (every enemy hit adds 6 Static Debt on any weapon class while the relic is worn, weapon or gear). Example relics: The Boom Operator's Regret (Boom-Pole Halberd, decoy), Static Debt Collector (Shock Baton), Hero Prop Slug Gun (Pneumatic Shotgun, decoy), Focal Length: Adequate (Telephoto Rifle, decoy), Last Reel Overcoat (Utility Coat, decoy).

#### Scenario: Kind weights
- **WHEN** 10000 random items are generated
- **THEN** about 3000 are weapons, within 5 sigma

#### Scenario: Relic at tier 4
- **WHEN** a tier 4 item is generated
- **THEN** it has exactly one effect id and a relic name

#### Scenario: Weapons have a class
- **WHEN** any weapon item is generated
- **THEN** its weapon class is set and non-weapons have none

#### Scenario: Exotics are rare
- **WHEN** 1000 tier 1 to 3 weapons are generated without the exotic flag
- **THEN** none is a Prop-Tool

### Requirement: Rig Frames and sockets
Tier 5 and tier 6 items SHALL be Rig Frames with one lens socket and one cue socket. A lens gem SHALL fit only the lens socket and a cue core only the cue socket. A socketed gem SHALL add its small stat and its effect to the stat sheet while its frame is equipped; a gem in a frame in the bag SHALL do nothing.

Gem stat bonus is round(base plus per level times (level minus 1)), at least 1:

| Gem | Stat | Level 1 | Level 10 | Level 30 |
|---|---|---|---|---|
| Sodium Overdrive | damage percent | 5 | 10 | 20 |
| Chromatic Shearing | crit chance | 3 | 5 | 9 |
| Industrial Cyan, Monochrome Bleach | damage percent | 4 | 8 | 16 |
| Missed Mark | dodge cooldown | 4 | 7 | 13 |
| Budget Cut, Second Take | dodge cooldown | 3 | 6 | 12 |
| Cut to Black | crit chance | 3 | 5 | 9 |

#### Scenario: Frame gets its sockets
- **WHEN** a tier 5 chest is generated
- **THEN** its sockets are an empty lens and an empty cue

#### Scenario: Gem adds its stat
- **WHEN** a level 1 Sodium Overdrive is socketed in an equipped frame
- **THEN** the sheet's damage percent rises by 5

#### Scenario: Bag frames do nothing
- **WHEN** a frame with a gem sits in the bag
- **THEN** the sheet is unchanged

#### Scenario: Wrong socket
- **WHEN** a cue core is socketed
- **THEN** it goes to the cue socket and never the lens socket

### Requirement: Tier 6 paradox rules
A tier 6 item SHALL carry 4 or 5 affixes of which 1 or 2 are paradox affixes, one is a refund and the rest are ordinary. A paradox affix SHALL roll its listed maximum times level scaling times a random factor from 2 to 3.5, rounded, and SHALL ignore the ordinary caps of its stat. Paradox affixes SHALL be shown corrupted. Tier 6 SHALL drop only above Friction 0. A rerolled paradox affix SHALL stay paradox.

Paradox ranges at item level 1 (growth per level in brackets):

| Paradox affix | Listed maximum | Range at level 1 | Range at level 10 | Applies to |
|---|---|---|---|---|
| Splash radius percent (3 percent) | 80 | 160 to 280 | 203 to 356 | weapon, gloves |
| Damage percent (3 percent) | 12 | 24 to 42 | 30 to 53 | weapon |
| Crit damage percent (3 percent) | 25 | 50 to 88 | 64 to 111 | weapon, head |
| Crit damage while still (3 percent) | 60 | 120 to 210 | 152 to 267 | rifle |
| Attack speed percent (2 percent) | 10 | 20 to 35 | 24 to 41 | weapon, gloves |
| Move speed percent (2 percent) | 9 | 18 to 32 | 21 to 37 | boots, chest, lanyard |
| Retention (15 percent) | 20 | 40 to 70 | 94 to 165 | chest, lanyard, head |
| Armour (15 percent) | 4 | 8 to 14 | 19 to 33 | any armour slot |
| Leech percent (2 percent) | 3 | 6 to 11 | 7 to 12 | weapon, gloves, lanyard |

Ordinary (non-paradox) affix values never exceed their listed maximum times level scaling: flat damage tops out at 5 at level 1, 12 at level 10 and 19 at level 20.

Example: a level 1 tier 6 halberd rolling Splash radius 240 and Damage 30 has splatter (kill blob radius range 1.5 to 2.5) multiplied by 1 plus 2.4 plus the base 0.1, which is 3.5.

#### Scenario: Paradox count
- **WHEN** 200 tier 6 items are generated
- **THEN** each has 1 or 2 paradox affixes and 4 or 5 affixes in total

#### Scenario: Paradox beats the ordinary cap
- **WHEN** a level 1 paradox damage affix rolls
- **THEN** its value is between 24 and 42 and the ordinary maximum is 12

#### Scenario: Ordinary affixes stay capped
- **WHEN** 1000 level 1 non-paradox flat damage affixes are rolled
- **THEN** none exceeds 5

#### Scenario: Friction gate
- **WHEN** a tier 6 item is requested through a drop roll at Friction 0
- **THEN** the tier weights give zero chance and no tier 6 appears

#### Scenario: Paradox survives a reroll
- **WHEN** a paradox affix is rerolled at the Dubbing Booth
- **THEN** the new affix is another paradox affix

### Requirement: Redaction drops
Redactions SHALL drop only with Friction above 0. The chance per kill SHALL be Friction divided by 100 times 25 percent, times 3 for elites, capped at 100 percent. The amount SHALL be 1 plus the whole number of 40s in Friction. Destroying a camera post SHALL always drop one Redaction.

| Friction | Chance per normal kill | Chance per elite kill | Amount |
|---|---|---|---|
| 10 | 2.5 percent | 7.5 percent | 1 |
| 25 | 6.25 percent | 18.75 percent | 1 |
| 40 | 10 percent | 30 percent | 2 |
| 50 | 12.5 percent | 37.5 percent | 2 |
| 80 | 20 percent | 60 percent | 3 |
| 100 | 25 percent | 75 percent | 3 |

#### Scenario: No Friction no Redactions
- **WHEN** 5000 enemies die at Friction 0
- **THEN** no Redaction drops

#### Scenario: Amount steps
- **WHEN** a Redaction drops at Friction 39, 40 and 80
- **THEN** the amounts are 1, 2 and 3

#### Scenario: Camera post
- **WHEN** a camera post breaks at Friction 0
- **THEN** one Redaction drop appears

#### Scenario: Elite triple
- **WHEN** 4000 elites die at Friction 50
- **THEN** about 1500 Redaction drops appear (37.5 percent)

### Requirement: Pickup, scatter and bag limits
Drops SHALL scatter 0.3 to 1.2 m from the kill on walkable floor, arc for a moment and be pickable after 20 steps of age. Currency, stim and tape drops SHALL be pulled in within 1.6 m plus 0.1 m per point of detection. Item drops SHALL be taken when the player is within 1.0 m and the bag has room. The bag SHALL hold 40 items; stims SHALL cap at 5. A dropped item SHALL not be re-taken until the player has left its 2.0 m neighbourhood.

#### Scenario: Pickup delay
- **WHEN** a scrip drop lands next to the player
- **THEN** it is picked up no earlier than 20 steps after it landed

#### Scenario: Magnet radius
- **WHEN** the player stands 1.5 m from a scrip drop with detection 0
- **THEN** it is collected, and at 1.7 m it is not

#### Scenario: Detection widens the magnet
- **WHEN** the player has detection 3 (adds 0.3 m)
- **THEN** a scrip drop 1.8 m away is collected

#### Scenario: Full bag leaves items
- **WHEN** the bag holds 40 items and the player walks over an item drop
- **THEN** the item stays on the floor and a scrip drop beside it is still collected

#### Scenario: Stims cap at five
- **WHEN** the player holds 5 stims and walks over a stim drop
- **THEN** the drop stays

#### Scenario: Dropped item is not re-taken
- **WHEN** the player drops an item from the bag and stands still
- **THEN** it stays on the floor until the player has moved more than 2.0 m away and returned

### Requirement: Starter kit
A new run SHALL start with 40 Scrip, 2 stims, a level 1 tier 1 Rebar Halberd equipped, and a level 1 tier 1 Shock Baton, Pneumatic Shotgun and Telephoto Rifle in the bag. The hub SHALL top stims up to at least 2 on every arrival.

#### Scenario: New run inventory
- **WHEN** a new run is created
- **THEN** equipped weapon is the Rebar Halberd, the bag holds three weapons and Scrip is 40

#### Scenario: Stim floor in the hub
- **WHEN** the player arrives in the hub with 0 stims
- **THEN** stims are 2

#### Scenario: Stim floor does not remove
- **WHEN** the player arrives in the hub with 4 stims
- **THEN** stims stay 4
