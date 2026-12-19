## ADDED Requirements

### Requirement: Six tiers and their shape
Every item SHALL have one of six tiers: 1 Common, 2 Uncommon, 3 Rare, 4 Epic, 5 Legendary, 6 Artifact, each with a fixed colour, affix count, forced affix groups, base-stat multiplier and value. Tier SHALL never be shown by colour alone: the tier name or a shape SHALL accompany it.

#### Scenario: Tier table
- **WHEN** the six tiers are described
- **THEN** the colours are white `#e8e8e8`, green `#36d96a`, blue `#3b8cff`, purple `#b455ff`, orange `#ff8a1f` and red `#ff2442`; the affix counts are 1, 2, 3 to 4, 3 to 4, 4 to 5 and 5 to 6; the base multipliers are 1.00, 1.14, 1.32, 1.56, 1.88 and 2.35; the level 1 plain values are 8, 20, 60, 220, 600 and 1500 scrip

#### Scenario: Tier 1 has one flat affix
- **WHEN** 200 tier 1 items are generated
- **THEN** every item has exactly 1 affix and it is a flat affix

#### Scenario: Tier 2 has a conditional
- **WHEN** 200 tier 2 items are generated
- **THEN** each has exactly 2 affixes, exactly one is conditional and the other is flat or plain

#### Scenario: Tier 3 has a refund
- **WHEN** 200 tier 3 items are generated
- **THEN** each has 3 or 4 affixes and at least one is leech or cooldown refund

#### Scenario: Tier 4 carries a relic rule
- **WHEN** 200 tier 4 items are generated
- **THEN** each has 3 or 4 affixes, exactly one effect id and a relic name

#### Scenario: Tiers 5 and 6 have sockets
- **WHEN** tier 5 and tier 6 items are generated
- **THEN** each has a sockets object with an empty lens and an empty cue, and tiers 1 to 4 have none

#### Scenario: No affix twice
- **WHEN** any item is generated
- **THEN** no affix id appears twice on it and every affix is allowed for the item's kind and weapon class

#### Scenario: Tier is not colour alone
- **WHEN** an item is shown in the bag, a tooltip or a drop label
- **THEN** its tier name is in the text

### Requirement: Affix groups and roll ranges
Affixes SHALL belong to the groups flat (tier 1 and up), plain and conditional (tier 2 and up), refund (tier 3 and up) and paradox (tier 6 only). An affix value SHALL be rolled uniformly between its minimum and maximum, times (1 plus its growth per level times (item level minus 1)), rounded, at least 1. Value SHALL be the tier value times (1 plus 0.2 times (level minus 1)) times (1 plus 0.12 per affix) times (1 plus 0.1 per calibration level), rounded, at least 1.

#### Scenario: Affix ranges at level 1
- **WHEN** affixes are rolled at item level 1
- **THEN** flat damage is 2 to 5, flat armour 2 to 4, flat move speed 2 to 4, damage percent 5 to 12, crit chance 3 to 8, crit damage 10 to 25, attack speed 4 to 10, retention 8 to 20, caffeine 5 to 12, dodge distance 5 to 12, detection 1 to 3, splatter 8 to 20, scrip find 5 to 12, stagger 8 to 18, leech 1 to 3 and dodge cooldown refund 5 to 12

#### Scenario: Flat damage growth
- **WHEN** flat damage affixes are rolled at levels 1, 10 and 20 (growth 0.15 per level)
- **THEN** their maxima are 5, 12 and 19

#### Scenario: Conditional and refund ranges
- **WHEN** the conditional affixes are rolled at level 1
- **THEN** crit vs. staggered is 10 to 22, damage vs. elites 8 to 18, crit while still 12 to 26, armour in paint 3 to 7 and move speed after dodge 4 to 9

#### Scenario: Value of a plain item
- **WHEN** a level 1 tier 3 item has 3 affixes and calibration 0
- **THEN** its value is round(60 times 1.36), which is 82

#### Scenario: Gems and brick
- **WHEN** a lens gem or cue core of tier 3 and level 1 is valued, and a prop brick
- **THEN** the gem is worth round(60 times 0.7) which is 42 and the brick is worth 0

### Requirement: Tier weights by level, source and Friction
The tier of a drop SHALL be rolled by weight. Base weights SHALL be 58, 28, 10.5, 2.8, 0.65 and 0 for tiers 1 to 6. The tier 1 weight SHALL be multiplied by the larger of 0.3 and 1 minus 0.02 times (level minus 1). The tier 6 weight SHALL be 0.015 per point of Friction. Elite drops SHALL multiply the weights by 0.4, 1, 2, 3, 4 and 2.

#### Scenario: Boss multipliers are not used
- **WHEN** boss multipliers 0, 0.5, 3, 8, 10 and 3 exist in the tuning table
- **THEN** no drop roll passes the boss flag and they do not act

#### Scenario: Tier 6 needs Friction
- **WHEN** 10000 drops are rolled at Friction 0
- **THEN** none is tier 6

#### Scenario: Weights by level
- **WHEN** the weights at Friction 0 are computed for levels 1, 10, 20 and 50
- **THEN** the tier 1 weights are 58, 47.56, 35.96 and 17.4 (the floor) and tiers 2 to 5 stay 28, 10.5, 2.8 and 0.65

#### Scenario: Tier 6 weight is linear
- **WHEN** the weights at Friction 25, 50 and 100 are computed
- **THEN** the tier 6 weights are 0.375, 0.75 and 1.5

#### Scenario: Tier 6 share at Friction 100
- **WHEN** 10000 non-elite tiers are rolled at level 1 and Friction 100
- **THEN** about 148 are tier 6 (1.5 percent of a total weight of 101.45), within 5 sigma

#### Scenario: Elite mix
- **WHEN** the weights for an elite at level 1 and Friction 0 are computed
- **THEN** they are 23.2, 28, 21, 8.4, 2.6 and 0

#### Scenario: Boss kill uses elite weights
- **WHEN** the Understudy dies
- **THEN** its tier weights are those of an elite, not of an elite times the boss multipliers

### Requirement: Drop tables per enemy kind
A slain enemy SHALL always drop Scrip and SHALL roll for an item, a stim and Tape & Bolts by its kind's table. Elites SHALL always drop an item. Scrip SHALL be a uniform roll from the kind's low to its high plus one, times (1 plus 0.2 times (level minus 1)), times 2.5 for elites, times (1 plus the Scrip-found stat), rounded down, at least 1. Tape SHALL be round(1 plus 0.5 times level), times 2 for elites. Only the heretic SHALL roll the item tier twice and keep the better.

#### Scenario: Table values
- **WHEN** the tables for stand-in, drone, enforcer, heretic, runner and understudy are read
- **THEN** Scrip is 2 to 5, 3 to 7, 5 to 10, 4 to 9, 2 to 6 and 6 to 12; item chance 8, 12, 20, 30, 10 and 25 percent; stim chance 3, 4, 6, 6, 5 and 8 percent; tape chance 5, 12, 10, 8, 6 and 10 percent; tier rolls 1, 1, 1, 2, 1 and 1

#### Scenario: Elite adjustments
- **WHEN** an elite dies
- **THEN** Scrip is times 2.5, the item chance is 100 percent, the stim chance rises by 15 points, the tape chance by 30 points and the tape amount doubles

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
- **WHEN** 20000 heretic tiers are rolled at level 1 and Friction 0
- **THEN** the tier shares are about 33.7, 40.4, 19.2, 5.5 and 1.3 percent for tiers 1 to 5, against 58.0, 28.0, 10.5, 2.8 and 0.65 for a single roll

#### Scenario: Scrip scaling
- **WHEN** a level 3 elite stand-in dies with Scrip found +10 percent
- **THEN** its Scrip is between 7 and 23

#### Scenario: Tape amount
- **WHEN** a non-elite drops tape at levels 1 and 3, and an elite at level 3
- **THEN** the amounts are 2, 3 and 5

#### Scenario: Items carry the enemy's level
- **WHEN** a level 8 enemy drops an item
- **THEN** the item's level is 8, whatever the character level

### Requirement: Compliance boosts item chance
The item chance of a non-elite drop SHALL be multiplied by 1 plus Compliance divided by 200, capped at 100 percent.

#### Scenario: Multiplier values
- **WHEN** Compliance is 0, 25, 50 and 100
- **THEN** the multipliers are 1.000, 1.125, 1.250 and 1.500 and a stand-in's item chance is 8.0, 9.0, 10.0 and 12.0 percent

#### Scenario: Cap at certainty
- **WHEN** the base chance times the multiplier exceeds 1
- **THEN** the chance is 1

#### Scenario: Elites unaffected
- **WHEN** an elite dies at Compliance 0 and at Compliance 100
- **THEN** both drop an item with probability 1

### Requirement: Item kinds, bases and exotics
A random item SHALL pick its kind by weight: weapon 30, head 14, chest 16, gloves 12, boots 14, lanyard 14. A weapon SHALL pick its class evenly among halberd, baton, shotgun and rifle; the Prop-Tool class SHALL join with weight 0.5 at tier 5 and 6 or from the Vending Machine. A tier 4 item SHALL be a named relic of its slot with one rule rewrite.

#### Scenario: Weapon bases
- **WHEN** the weapon bases are listed at level 1 and tier 1
- **THEN** halberds are Rebar 24, Conduit 27 and Boom-Pole 22 damage; batons Shock 9, Taped Shocker 8 and Cable Truncheon 10; shotguns Pneumatic 14 and Slurry Canister Gun 12; rifles Telephoto 32 and Long-Lens 36; Prop-Tools Leaking Floodlight 11 and Rigged Megaphone 13

#### Scenario: Armour bases
- **WHEN** the armour bases are listed at level 1 and tier 1
- **THEN** heads give armour 3 (Plastic Visor), 2 (Ranging Optic) and 4 (Safety Goggles); chests armour 8, 12 and 5 with retention 20, 10 and 35 (Utility Coat, Kevlar Rig, Hi-Vis Vest); gloves armour 2, 3 and 1; boots armour 3, 5 and 4; lanyards armour 1 (Visitor Pass), retention 15 (Press Credentials) and retention 10 with caffeine 5 (Unpaid Intern Badge)

#### Scenario: Kind weights
- **WHEN** 10000 random items are generated
- **THEN** about 3000 are weapons, within 5 sigma

#### Scenario: Relic at tier 4
- **WHEN** a tier 4 item is generated
- **THEN** it has exactly one effect id (cardboard_decoy or static_debt) and a relic name

#### Scenario: Exotics are rare
- **WHEN** 1000 tier 1 to 3 weapons are generated without the exotic flag
- **THEN** none is a Prop-Tool

#### Scenario: Exotic share at tier 5
- **WHEN** 10000 tier 5 weapon classes are rolled without a fixed class
- **THEN** the Prop-Tool share is about 11 percent (0.5 of 4.5)

### Requirement: Rig Frames and sockets
Tier 5 and tier 6 items SHALL be Rig Frames with one lens socket and one cue socket. A lens gem SHALL fit only the lens socket and a cue core only the cue socket. A socketed gem SHALL add its small stat and its effect while its frame is equipped; a gem in a frame in the bag SHALL do nothing. A gem's stat SHALL be round(base plus per level times (level minus 1)), at least 1.

#### Scenario: Gem stats
- **WHEN** the gems are generated at levels 1, 10 and 30
- **THEN** Sodium Overdrive gives damage percent 5, 10, 20; Chromatic Shearing crit chance 3, 5, 9; Industrial Cyan and Monochrome Bleach damage percent 4, 8, 16; Missed Mark dodge cooldown 4, 7, 13; Budget Cut and Second Take dodge cooldown 3, 6, 12; Cut to Black crit chance 3, 5, 9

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
A tier 6 Artifact SHALL carry 5 or 6 affixes of which 1 or 2 are paradox affixes, one is a refund and the rest are ordinary. A paradox affix SHALL roll its listed maximum times level scaling times a random factor from 2 to 3.5, rounded, and SHALL ignore the ordinary caps of its stat. Paradox affixes SHALL be shown corrupted. A rerolled paradox affix SHALL stay paradox.

#### Scenario: Paradox count
- **WHEN** 200 tier 6 items are generated
- **THEN** each has 1 or 2 paradox affixes and 5 or 6 affixes in total

#### Scenario: Paradox ranges at level 1
- **WHEN** paradox affixes are rolled at level 1
- **THEN** splatter is 160 to 280, damage percent 24 to 42, crit damage 50 to 88, crit while still 120 to 210, attack speed 20 to 35, move speed 18 to 32, retention 40 to 70, armour 8 to 14 and leech 6 to 11

#### Scenario: Paradox beats the ordinary cap
- **WHEN** a level 1 paradox damage affix rolls
- **THEN** its value is between 24 and 42 and the ordinary maximum is 12

#### Scenario: Ordinary affixes stay capped
- **WHEN** 1000 level 1 non-paradox flat damage affixes are rolled
- **THEN** none exceeds 5

#### Scenario: Paradox survives a reroll
- **WHEN** a paradox affix is rerolled at the reroll station
- **THEN** the new affix is another paradox affix

### Requirement: Redaction drops
Redactions SHALL drop only with Friction above 0. The chance per kill SHALL be Friction divided by 100 times 25 percent, times 3 for elites, capped at 100 percent. The amount SHALL be 1 plus the whole number of 40s in Friction. Destroying a camera post SHALL always drop one Redaction.

#### Scenario: Chance table
- **WHEN** Friction is 10, 40 and 100
- **THEN** the chance per normal kill is 2.5, 10 and 25 percent, per elite kill 7.5, 30 and 75 percent, and the amount is 1, 2 and 3

#### Scenario: No Friction no Redactions
- **WHEN** 5000 enemies die at Friction 0
- **THEN** no Redaction drops

#### Scenario: Amount steps
- **WHEN** a Redaction drops at Friction 39, 40 and 80
- **THEN** the amounts are 1, 2 and 3

#### Scenario: Camera post
- **WHEN** a camera post breaks at Friction 0
- **THEN** one Redaction drop appears

### Requirement: Pickup, scatter and bag limits
Drops SHALL scatter 0.3 to 1.2 m from the kill on walkable floor and be pickable after 14 steps of age. Currency, stim and tape drops SHALL be pulled in within 2.8 m plus 0.1 m per point of detection. Item drops SHALL be taken when the player is within 1.3 m and the bag has room. The bag SHALL hold 40 items and stims SHALL cap at 5. A dropped item SHALL not be re-taken until the player has been farther than 3.2 m from it.

#### Scenario: Pickup delay
- **WHEN** a scrip drop lands next to the player
- **THEN** it is picked up no earlier than 14 steps after it landed

#### Scenario: Magnet radius
- **WHEN** the player stands 2.7 m from a scrip drop with detection 0
- **THEN** it is collected, and at 2.9 m it is not

#### Scenario: Detection widens the magnet
- **WHEN** the player has detection 3 (adds 0.3 m)
- **THEN** a scrip drop 3.0 m away is collected

#### Scenario: Full bag leaves items
- **WHEN** the bag holds 40 items and the player walks over an item drop
- **THEN** the item stays on the floor and a scrip drop beside it is still collected

#### Scenario: Stims cap at five
- **WHEN** the player holds 5 stims and walks over a stim drop
- **THEN** the drop stays

#### Scenario: Dropped item is not re-taken
- **WHEN** the player drops an item from the bag and stands still
- **THEN** it stays on the floor until the player has moved farther than 3.2 m away and returned

### Requirement: Starter kit
A new run SHALL start with 40 Scrip, 2 stims, a level 1 tier 1 Rebar Pole-Cannon equipped, and a level 1 tier 1 Shock Baton, Pneumatic Shotgun and Telephoto Rifle in the bag. The hub SHALL top stims up to at least 2 on every arrival.

#### Scenario: New run inventory
- **WHEN** a new run is created
- **THEN** equipped weapon is the Rebar Pole-Cannon, the bag holds three weapons and Scrip is 40

#### Scenario: Stim floor in the hub
- **WHEN** the player arrives in the hub with 0 stims
- **THEN** stims are 2

#### Scenario: Stim floor does not remove
- **WHEN** the player arrives in the hub with 4 stims
- **THEN** stims stay 4
