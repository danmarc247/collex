## MODIFIED Requirements

### Requirement: Six tiers and their shape
Every item SHALL have one of six tiers: 1 Common, 2 Uncommon, 3 Rare, 4 Epic, 5 Legendary, 6 Artifact, each with a fixed colour, affix count, forced affix groups, base-stat multiplier and value. Tier SHALL never be shown by colour alone: the tier name or a shape SHALL accompany it.

#### Scenario: Tier table
- **WHEN** the six tiers are described
- **THEN** the colours are white `#e8e8e8`, green `#36d96a`, blue `#3b8cff`, purple `#b455ff`, orange `#ff8a1f` and red `#ff2442`; the affix counts are 0, 1, 2 to 3, 4, 1 unique plus 1 to 2 ordinary, and 2 fixed uniques; the base multipliers are 1.00, 1.14, 1.32, 1.56, 1.88 and 2.35; the level 1 plain values are 8, 20, 60, 220, 600 and 1500 scrip

#### Scenario: Tier 1 has no affixes
- **WHEN** 200 tier 1 items are generated
- **THEN** every item has only its base stats and zero affixes

#### Scenario: Tier 2 has one or two direct affixes
- **WHEN** 200 tier 2 items are generated
- **THEN** each has exactly one flat or plain affix and none is conditional

#### Scenario: Tier 3 has a refund
- **WHEN** 200 tier 3 items are generated
- **THEN** each has two affixes with a 20% chance of a third from item level 20 and at least one is leech or cooldown refund

#### Scenario: Tier 4 carries a relic rule
- **WHEN** 200 tier 4 items are generated
- **THEN** each has four affixes, exactly one effect id and a relic name

#### Scenario: Tiers 5 and 6 have sockets
- **WHEN** tier 5 and tier 6 items are generated
- **THEN** only tier 5 has an empty lens and cue. An Artifact from an old save may return its gems but cannot accept any

#### Scenario: No affix twice
- **WHEN** any item is generated
- **THEN** no affix id appears twice on it and every affix is allowed for the item's kind and weapon class

#### Scenario: Tier is not colour alone
- **WHEN** an item is shown in the bag, a tooltip or a drop label
- **THEN** its tier name is in the text

### Requirement: Affix groups and roll ranges
Ordinary affixes SHALL use flat and plain rolls from tier 2, refunds from tier 3 and conditionals from tier 4 through tier 5. Values SHALL be uniform between the listed bounds, scaled by level, rounded and at least 1. Only a green peak may exceed its cap. Price SHALL be the rounded tier value times (1 + 0.2 per level above one) times (1 + 0.12 per affix) times (1 + 0.1 per calibration), at least 1.

#### Scenario: Affix ranges at level 1
- **WHEN** affixes are rolled at item level 1
- **THEN** flat damage is 2 to 5, flat armour 2 to 4, flat move speed 2 to 4, damage percent 5 to 12, crit chance 3 to 8, crit damage 10 to 25, attack speed 4 to 10, retention 8 to 20, caffeine 5 to 12, dodge distance 5 to 12, detection 1 to 3, splatter 8 to 20, scrip find 5 to 12, stagger 8 to 18, leech 1 to 3 and dodge cooldown refund 5 to 12

#### Scenario: Flat damage growth
- **WHEN** flat damage affixes are rolled at levels 1, 10 and 20 (growth 0.15 per level) on tier 3 and on tier 2
- **THEN** the maxima of tier 3 are 5, 12 and 19 and those of tier 2, with its peak rolls, 6, 15 and 24

#### Scenario: Conditional and refund ranges
- **WHEN** the conditional affixes are rolled at level 1
- **THEN** crit vs. staggered is 10 to 22, damage vs. elites 8 to 18, crit while still 12 to 26, armour in paint 3 to 7 and move speed after dodge 4 to 9

#### Scenario: Value of a plain item
- **WHEN** a level 1 tier 3 item has 2 affixes and calibration 0
- **THEN** its value is round(60 times 1.24), which is 74

#### Scenario: Gems and brick
- **WHEN** a lens gem or cue core of tier 3 and level 1 is valued, and a prop brick
- **THEN** the gem is worth round(60 times 0.7) which is 42 and the brick is worth 0

### Requirement: Item kinds, bases and exotics
A random item SHALL pick its kind by weight: weapon 30, head 14, chest 16, gloves 12, boots 14, lanyard 14. A weapon SHALL pick its class evenly among halberd, baton, shotgun and rifle; the Rigged Floodlight class SHALL join with weight 0.5 at tier 5 and 6 or from the Fabricator. A tier 4 item SHALL be a named relic of its slot with one rule rewrite.

#### Scenario: Weapon bases
- **WHEN** the weapon bases are listed at level 1 and tier 1
- **THEN** halberds are Rebar 24, Conduit 27 and Boom-Pole 22 damage; batons Shock 9, Stun Baton 8 and Cable Baton 10; shotguns Pneumatic 14 and Slurry Shotgun 12; rifles Telephoto 32 and Long-Lens 36; Rigged Floodlights Floodlight 11 and Megaphone 13

#### Scenario: Armour bases
- **WHEN** the armour bases are listed at level 1 and tier 1
- **THEN** heads give armour 3 (Plastic Visor), 2 (Targeting Visor) and 4 (Safety Goggles); chests armour 8, 12 and 5 (Work Coat, Kevlar Vest, Safety Vest); gloves armour 2, 3 and 1; boots armour 3, 5 and 4; lanyards armour 1 (Visitor Badge), retention 12 (Press Badge) and retention 10 (Intern Badge)

#### Scenario: Kind weights
- **WHEN** 10000 random items are generated
- **THEN** about 3000 are weapons, within 5 sigma

#### Scenario: Relic at tier 4
- **WHEN** a tier 4 item is generated
- **THEN** it has exactly one effect id (cardboard_decoy or static_debt) and a relic name

#### Scenario: Exotics are rare
- **WHEN** 1000 tier 1 to 3 weapons are generated without the exotic flag
- **THEN** none is a Rigged Floodlight

#### Scenario: Exotic share at tier 5
- **WHEN** 10000 tier 5 weapon classes are rolled without a fixed class
- **THEN** the Rigged Floodlight share is about 11 percent (0.5 of 4.5)

### Requirement: Rig Frames and sockets
Only tier 5 items SHALL be Rig Frames with one lens socket and one cue socket. A lens gem SHALL fit only the lens socket and a cue core only the cue socket. A socketed gem SHALL add its small stat and its effect while its frame is equipped; a gem in a frame in the bag SHALL do nothing. A gem's stat SHALL be round(base plus per level times (level minus 1)), at least 1.

#### Scenario: Gem stats
- **WHEN** the gems are generated at levels 1, 10 and 30
- **THEN** Glare Lens gives damage percent 5, 10, 20; Triple Strike Lens crit chance 3, 5, 9; Speed Paint Lens and Compliance Lens damage percent 4, 8, 16; Freeze Dodge Cue dodge cooldown 4, 7, 13; Cardboard Pack Cue and Exploding Decoy Cue dodge cooldown 3, 6, 12; Void Tile Cue crit chance 3, 5, 9

#### Scenario: Frame gets its sockets
- **WHEN** a tier 5 chest is generated
- **THEN** its sockets are an empty lens and an empty cue

#### Scenario: Gem adds its stat
- **WHEN** a level 1 Glare Lens is socketed in an equipped frame
- **THEN** the sheet's damage percent rises by 5

#### Scenario: Bag frames do nothing
- **WHEN** a frame with a gem sits in the bag
- **THEN** the sheet is unchanged

#### Scenario: Wrong socket
- **WHEN** a cue core is socketed
- **THEN** it goes to the cue socket and never the lens socket

### Requirement: Tier 6 paradox rules
A tier 6 Artifact SHALL carry exactly two unique Paradox affixes fixed by base, with each catalog maximum scaled by level and rounded. Its affixes SHALL include their own costs. No normal roll, random drawback, extra passive effect, socket bonus or overclock may be added.

#### Scenario: Paradox count
- **WHEN** 200 tier 6 items are generated
- **THEN** each has exactly two paradox affixes and nothing else

#### Scenario: Paradox ranges at level 1
- **WHEN** paradox affixes are rolled at level 1
- **THEN** each is fixed at its own catalog maximum

#### Scenario: Paradox beats the ordinary cap
- **WHEN** a level 1 paradox damage affix rolls
- **THEN** its value is 36 and the ordinary maximum is 12

#### Scenario: Ordinary affixes stay capped
- **WHEN** 1000 level 1 non-paradox flat damage affixes are rolled on tiers 3 to 6
- **THEN** none exceeds 5, and only a tier 2 peak roll reaches 6

#### Scenario: Paradox survives a reroll
- **WHEN** a reroll names a paradox affix at the Reforge Terminal
- **THEN** it is refused without cost, and the affix stays paradox

#### Scenario: An Artifact states its drawback
- **WHEN** 500 tier 6 items drop at level 30
- **THEN** each names at least one drawback, and wearing it applies that drawback

## ADDED Requirements

### Requirement: Equipment generation and maintenance
Equipment SHALL follow the same limits in the bag, shops, crafting and saves.

#### Scenario: Base and ordinary equipment
- **WHEN** gear is produced for any slot
- **THEN** Common has zero modifiers, Uncommon one, Rare two with a 20% chance of three from level 20, and Epic four distinct affixes including on named relics
- **AND** armour has only primary defence before affixes

#### Scenario: Legendary equipment
- **WHEN** a Legendary is produced
- **THEN** it has one unique skill change and one ordinary affix, or two ordinary affixes at item level 30

#### Scenario: Artifact identity
- **WHEN** an Artifact is produced from any source
- **THEN** its unique affixes and values are fixed by design and item level, without normal rolls or additional random modifiers

#### Scenario: Workshop limits
- **WHEN** the bench imprints Common equipment or attempts to change an Artifact
- **THEN** a successful first imprint promotes Common to Uncommon and Artifact affixes cannot be changed
- **AND** overclocking Uncommon, Rare or Epic gear replaces one unprotected normal affix and names the loss in the preview
