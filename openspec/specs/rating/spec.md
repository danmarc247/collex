# rating Specification

## Purpose

Compliance and Friction: what raises and lowers them and what they change.

## Requirements

### Requirement: Compliance gain from kills and streaks
Every kill SHALL raise Compliance by 1 plus the current streak length divided by 3. A kill continues the streak when it happens within 180 steps (3 s) of the previous kill; otherwise the streak restarts at 1. The streak SHALL lapse to 0 when 180 steps pass without a kill, and on the player's death. Compliance SHALL be clamped to 0 through 100. A compliance event SHALL be emitted whenever the whole-number part changes, with the delta of the whole numbers and the reason kill, streak or decay.

#### Scenario: Reference values <!-- scenario-id: rating-compliance-gain-from-kills-and-streaks-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Kill number in the streak | Gain (1 plus n/3) | Total after n kills |
|---|---|---|
| 1 | 1.333 | 1.33 |
| 2 | 1.667 | 3.00 |
| 3 | 2.000 | 5.00 |
| 4 | 2.333 | 7.33 |
| 5 | 2.667 | 10.00 |
| 10 | 4.333 | 28.33 |
| 15 | 6.000 | 55.00 |
| 20 | 7.667 | 90.00 |

With Monochrome Bleach every gain is times 1.5: five kills in a streak give 15.00 and 17 kills reach 100 (102 before the clamp).

Spread-out kills: ten kills 4 seconds apart each restart the streak (gain 1.333) and give 13.3, while ten kills 1 second apart give 28.3.

#### Scenario: Streak raises Compliance
- **WHEN** five enemies die within 180 steps of each other
- **THEN** Compliance is 10.0 (plus or minus 0.01) and compliance events were emitted

#### Scenario: Gap restarts the streak
- **WHEN** two kills happen 181 steps apart
- **THEN** the second kill gains 1.333, not 1.667

#### Scenario: Window is measured from the last kill
- **WHEN** kills happen every 170 steps for 10 kills
- **THEN** the streak keeps growing and Compliance is 28.33

#### Scenario: Cap <!-- scenario-id: rating-compliance-gain-from-kills-and-streaks-cap -->
- **WHEN** 30 kills happen in one streak
- **THEN** Compliance is 100, not higher

#### Scenario: Death resets the streak
- **WHEN** the player dies with a streak of 7
- **THEN** the streak is 0 after respawn and Compliance keeps its value

### Requirement: Compliance decay
Compliance SHALL fall by 1 for every 300 steps (5 s) in which no enemy dies. A kill SHALL restart that count. Decay SHALL not take Compliance below 0 and SHALL emit a compliance event with reason decay.

| Time since the last kill | Compliance lost |
|---|---|
| 4.9 s | 0 |
| 5 s | 1 |
| 25 s | 5 |
| 50 s | 10 |

A run that reached 10.0 with five fast kills and then stood still returns to 0 after 50 s.

#### Scenario: First decay after five seconds
- **WHEN** 300 steps pass after a kill at Compliance 10
- **THEN** Compliance is 9 (plus the fraction it already had) and a compliance event with reason decay and delta -1 is emitted

#### Scenario: Kill restarts the clock
- **WHEN** a kill happens at step 290 of the count
- **THEN** no decay happens at step 300

#### Scenario: Floor <!-- scenario-id: rating-compliance-decay-floor -->
- **WHEN** Compliance is 0 and 1000 steps pass
- **THEN** it stays 0 and no event is emitted

#### Scenario: Decay does not touch the streak
- **WHEN** Compliance decays while the streak is 0
- **THEN** the streak stays 0

### Requirement: What Compliance does
Compliance SHALL multiply the item chance of non-elite drops by 1 plus Compliance divided by 200 (up to 1.5 at 100). The HUD and the sound mix SHALL read Compliance as a value from 0 to 100; it has no steps or bands of its own in the presentation. Compliance SHALL NOT change enemy stats or the damage formula.

#### Scenario: Reference values <!-- scenario-id: rating-what-compliance-does-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Compliance | Item chance multiplier |
|---|---|
| 0 | 1.000 |
| 25 | 1.125 |
| 50 | 1.250 |
| 75 | 1.375 |
| 100 | 1.500 |

#### Scenario: Loot multiplier
- **WHEN** a Proxy Frame dies at Compliance 50
- **THEN** its item chance is 10 percent (0.08 times 1.25)

#### Scenario: Elites ignore it
- **WHEN** an elite dies at Compliance 0
- **THEN** it still drops an item

#### Scenario: Damage is unchanged
- **WHEN** the same hit is dealt at Compliance 0 and at Compliance 100
- **THEN** the amounts are equal

#### Scenario: Presentation reads the store
- **WHEN** Compliance is 50
- **THEN** the HUD store carries 50 and the presentation layers scale by 0.5

### Requirement: Friction sources
Friction SHALL rise only through unscripted acts. Every source SHALL emit a friction event with a reason. Friction SHALL be clamped to 0 through 100.

#### Scenario: Reference values <!-- scenario-id: rating-friction-sources-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Source | Amount | Condition and reset | Reason in the event |
|---|---|---|---|
| Destroying a camera post | +8, and one Cipher Key drops | each camera post once; 1 to 3 per sector | camera |
| Standing still while a pack is awake | +6 per 480 steps (8 s) | the counter runs while the player is not moving and an awake enemy is within 12 m; any movement or no awake enemy within 12 m resets the counter to 0 | stillness |
| Leaving a sector without a kill | +15 | when the player leaves a sector level (through the exit or by travelling to the hub) with zero kills in that level | unscripted_exit |

Worked amounts: four camera posts give 32. Sixteen seconds of stillness in front of an awake pack give 12 (two ticks). Walking away from a freshly entered tenement gives 15. Reaching 100 takes about 13 camera posts, so Friction is a slow meter.

These three are the sources of every floor. A rigged offer taken adds 10 (`zone-points-of-interest`).

#### Scenario: Shooting a camera
- **WHEN** a camera post is destroyed at Friction 0
- **THEN** Friction is 8, a friction event with reason camera is emitted and a Cipher Key drop appears

#### Scenario: Stillness under attack
- **WHEN** the player stands still for 480 steps while a pack is awake within 12 m
- **THEN** Friction rises by 6

#### Scenario: Moving resets the stillness count
- **WHEN** the player stands still for 470 steps, moves one step and stands still for 100 steps
- **THEN** Friction has not risen

#### Scenario: Far packs do not count
- **WHEN** the player stands still for 960 steps with the nearest awake enemy 14 m away
- **THEN** Friction is unchanged

#### Scenario: Empty sector exit
- **WHEN** the player enters the tenement, kills nothing and travels back to the hub
- **THEN** Friction rises by 15 with reason unscripted_exit

#### Scenario: Killing one enemy avoids it
- **WHEN** the player kills one enemy in a sector and then travels to the hub
- **THEN** Friction does not rise

#### Scenario: Cap <!-- scenario-id: rating-friction-sources-cap -->
- **WHEN** Friction is 95 and a camera post breaks
- **THEN** Friction is 100

### Requirement: Friction persistence
Friction SHALL NOT decay with time and SHALL NOT reset on death, level change or respawn. Friction and Compliance SHALL be saved with the run. Spending Cipher Keys SHALL NOT lower Friction.

#### Scenario: Death keeps Friction
- **WHEN** the player dies at Friction 40 and respawns
- **THEN** Friction is 40

#### Scenario: Time does not heal
- **WHEN** 36000 steps pass at Friction 40 with no new source
- **THEN** Friction is 40

#### Scenario: Save keeps both meters
- **WHEN** a save is written at Compliance 12 and Friction 40 and loaded into a new simulation
- **THEN** the new simulation reports 12 and 40

#### Scenario: Cipher Keys are not a payment
- **WHEN** the player spends 3 Cipher Keys at the Telemetry Archive
- **THEN** Friction is unchanged

### Requirement: What Friction does
Friction SHALL (a) promote each non-elite member of a waking pack to elite with probability Friction divided by 400, (b) multiply the level-dependent tier 6 weight by 1 + 0.015 times Friction, leaving it zero below level 25, (c) drop Cipher Keys with chance Friction divided by 100 times 25 percent (times 3 for elites) in amounts of 1 plus one per full 40 points, (d) enter the Fabricator's tier weights the same way as drops, and (e) drive the interface decay value.

#### Scenario: Reference values <!-- scenario-id: rating-what-friction-does-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Friction | Elite promotion | Tier 6 weight (level 25) | Tier 6 share of a non-elite level 25 drop | Cipher Key chance per kill | Cipher Key amount |
|---|---|---|---|---|---|
| 0 | 0.00 percent | 0.0004 | 0.04 percent | 0.00 percent | none |
| 10 | 2.50 percent | 0.00046 | 0.046 percent | 2.50 percent | 1 |
| 25 | 6.25 percent | 0.00055 | 0.055 percent | 6.25 percent | 1 |
| 40 | 10.00 percent | 0.00064 | 0.064 percent | 10.00 percent | 2 |
| 50 | 12.50 percent | 0.0007 | 0.07 percent | 12.50 percent | 2 |
| 80 | 20.00 percent | 0.00088 | 0.088 percent | 20.00 percent | 3 |
| 100 | 25.00 percent | 0.001 | 0.10 percent | 25.00 percent | 3 |

At level 1 even maximum Friction leaves the Artifact chance at zero.

#### Scenario: Friction increases eligible Artifact drops
- **WHEN** 20000 non-elite drops are rolled at level 25 and Friction 100
- **THEN** about 20 are tier 6 (Artifact)

#### Scenario: Elites appear
- **WHEN** 200 packs of 5 wake at Friction 100
- **THEN** about 250 enemies are promoted

#### Scenario: Tier 6 weight is linear
- **WHEN** the non-elite weights at level 25 are computed for Friction 25 and 50
- **THEN** the tier 6 weights are 0.00055 and 0.0007

#### Scenario: Cipher Key amounts
- **WHEN** a Cipher Key drops at Friction 85
- **THEN** its amount is 3

### Requirement: Interface decay labels
The HUD SHALL name its bars and marks from the interface decay value (0 to 1, values outside clamped, non-numbers read as 0). Thresholds SHALL be 0.35 (slip), 0.6 (deep slip) and above 0.8 (leak). The Friction label SHALL always read ENTROPY (the HUD names Friction ENTROPY; the meter text for the rating itself is unchanged).

#### Scenario: Reference values <!-- scenario-id: rating-interface-decay-labels-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Decay | Health label | Energy label | Compliance label | Minimap | Damage number prefix |
|---|---|---|---|---|---|
| below 0.35 | INTEGRITY | STAMINA | RATING | shapes | none |
| 0.35 to below 0.6 | INTEGRITY | STAMINA | RATING | shapes | none |
| 0.6 up to and including 0.8 | COHERENCE | STAMINA | SYNC | shapes | none |
| above 0.8 | CHASSIS COHERENCE | NEURAL LOAD | SYNC DRIFT | stage marks | "Δ " |

Stage marks at high decay: enemy [TGT], elite [PRIME], drop [CACHE], station [NODE], exit [GATE]. A scanline and jitter overlay SHALL appear above decay 0.05, with jitter only above 0.5 and never with reduced motion.

#### Scenario: Labels leak
- **WHEN** decay is above 0.8
- **THEN** the health label reads CHASSIS COHERENCE

#### Scenario: Boundaries
- **WHEN** decay is 0.8 exactly and then 0.81
- **THEN** the health labels are COHERENCE and CHASSIS COHERENCE

#### Scenario: Slip at 0.35
- **WHEN** decay is 0.34 and then 0.35
- **THEN** the energy labels are both STAMINA (the energy label changes to NEURAL LOAD only above 0.8)

#### Scenario: Clamp and garbage
- **WHEN** decay is -3, 7 or not a number
- **THEN** the labels are those of 0, 1 and 0

#### Scenario: Marks at high decay
- **WHEN** decay is 0.9 and an elite is on the minimap
- **THEN** its dot is the text [PRIME]

#### Scenario: Reduced motion <!-- scenario-id: rating-interface-decay-labels-reduced-motion -->
- **WHEN** decay is 0.7 and reduced motion is on
- **THEN** no jitter class is set

### Requirement: Interface decay input
The decay value SHALL be derived from Friction and story progress. It SHALL be monotonic: more Friction never lowers it, more story progress never lowers it. It SHALL be 0 at Friction 0 with no story progress and at most 1. The value SHALL be 0.6 times Friction divided by 100, plus 0.4 times story progress (0 to 1), at most 1 (`interface-decay`).

#### Scenario: Zero at the start
- **WHEN** a new run is created
- **THEN** the decay value in the HUD store is 0

#### Scenario: Monotonic in Friction
- **WHEN** decay is computed for Friction 0, 25, 50, 75 and 100 with equal story progress
- **THEN** each value is greater than or equal to the previous one

#### Scenario: Bounded
- **WHEN** decay is computed for Friction 100 with maximum story progress
- **THEN** the value is at most 1

#### Scenario: Store is the only channel
- **WHEN** the HUD renders labels
- **THEN** it reads decay from the store and never from the simulation

### Requirement: Meter display
The HUD SHALL show Compliance growing leftward and Friction growing rightward from the middle of two thin opposed meters, each as a whole percent from 0 to 100. They SHALL form the thin line under the dock, without written numbers; pointing at a meter SHALL show its name and value, and both SHALL be its accessible name and value. Side and direction tell them apart, so colour is never the only cue. Gains SHALL appear as floating numbers with the compliance or friction style.

#### Scenario: Meter values
- **WHEN** the store holds Compliance 37.6 and Friction 8
- **THEN** the meters read 38 and 8

#### Scenario: Float on gain
- **WHEN** a compliance event with delta 2 is emitted
- **THEN** a floating text with the compliance style appears

#### Scenario: Float on friction
- **WHEN** a friction event with delta 8 is emitted
- **THEN** a floating text with the friction style appears

#### Scenario: Text equals fill
- **WHEN** a meter fills to 64 percent
- **THEN** the value shown when pointing at it reads 64
