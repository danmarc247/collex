# enemy-tactics Specification

## Purpose

Coordinate enemy packs through deterministic tactical decisions and bounded steering work.

## Requirements

### Requirement: Tactical intent from the Sutra rule tree
Every awake enemy SHALL hold one tactical intent chosen by the Sutra rule tree. The first matching rule in this order SHALL win: boss_surge, rally_pack (elite), retreat, kite, strike, rally_pack (pack member), flank, advance. Inputs: kind, elite flag, distance and attack range to its target, health share, awake enemies within 4 m, rally window, pack rally.

#### Scenario: Boss surge below 45 % health
- **WHEN** an awake understudy at 40 % health is evaluated 4.5 m from the player
- **THEN** its intent is boss_surge

#### Scenario: Elite rallies its pack after waking
- **WHEN** an unhurt elite enforcer that woke 10 steps ago is evaluated 8.5 m from the player
- **THEN** its intent is rally_pack

#### Scenario: Rally window closes after 60 steps
- **WHEN** the same unhurt elite enforcer has been awake for 60 steps and the player is 8.5 m away
- **THEN** its intent is advance

#### Scenario: Pack members join a rallying elite
- **WHEN** a stand-in of the same pack as a rallying elite is evaluated 9 m from the player
- **THEN** its intent is rally_pack

#### Scenario: Wounded heretic retreats
- **WHEN** a non-elite heretic at 20 % health is evaluated 5 m from the player
- **THEN** its intent is retreat

#### Scenario: Drone kites when the player closes in
- **WHEN** a drone at full health is evaluated 3 m from the player
- **THEN** its intent is kite

#### Scenario: Melee strike inside attack range
- **WHEN** a stand-in is evaluated 1.6 m from the player
- **THEN** its intent is strike

#### Scenario: Runner flanks with pack support
- **WHEN** a runner is evaluated 5 m from the player with 3 other awake enemies within 4 m of it
- **THEN** its intent is flank

#### Scenario: Lone runner advances
- **WHEN** a runner is evaluated 5 m from the player with no other awake enemy within 4 m
- **THEN** its intent is advance

### Requirement: Evaluation cadence
An awake enemy SHALL evaluate its intent on its first awake step and afterwards only on steps where the tick plus its entity index is a multiple of 8. Between evaluations it SHALL keep its cached intent. Sleeping enemies SHALL NOT be evaluated.

#### Scenario: Intent is held between evaluations
- **WHEN** a stand-in holding advance is moved to 1.6 m from the player on a step that is not its evaluation step
- **THEN** its intent stays advance until its next evaluation step, at most 8 steps later, where it becomes strike

#### Scenario: At most one evaluation per 8 steps
- **WHEN** an awake stand-in is stepped for 80 steps after its first evaluation
- **THEN** it is evaluated exactly 10 more times, each on a step where tick plus entity index is a multiple of 8

#### Scenario: Sleeping enemies are not evaluated
- **WHEN** a sleeping enforcer 14 m from the player is stepped 30 times
- **THEN** it has never been evaluated

### Requirement: Movement through Yuka steering
While chasing, an awake enemy SHALL take its desired direction from Yuka seek, arrive, flee and separation behaviours chosen by its cached intent, using the flow field around walls. Attack start, attack phases, telegraphs, damage and collision SHALL be unchanged.

#### Scenario: Retreating heretic gains distance
- **WHEN** a heretic at 20 % health with its attack on cooldown starts 5 m from a standing player and is stepped 30 times
- **THEN** its distance to the player has grown

#### Scenario: Kiting drone backs away
- **WHEN** a drone with its attack on cooldown starts 3 m from a standing player and is stepped 20 times
- **THEN** its distance to the player has grown

#### Scenario: Flanking runner swings to its side
- **WHEN** a flanking runner with its attack on cooldown starts 5 m east of a standing player, with 3 awake stand-ins within 4 m, and is stepped 15 times
- **THEN** it has moved more than 0.3 m sideways (along z), toward its preferred side

#### Scenario: Rallying elite holds position
- **WHEN** a freshly woken unhurt elite enforcer 8.5 m from a standing player is stepped 30 times
- **THEN** it has moved less than 0.3 m

#### Scenario: Pack member closes on the rally point
- **WHEN** a stand-in 4 m from its rallying elite and 9 m from the player is stepped 30 times
- **THEN** its distance to the elite has shrunk

#### Scenario: Boss surges faster
- **WHEN** an understudy at 40 % health starts 10 m from a standing player in open ground and is stepped 30 times
- **THEN** its speed is 1.3 times its base speed of 2.6 m/s, within 5 %

#### Scenario: Strike timing is unchanged
- **WHEN** a stand-in starts 1.2 m from a standing player with no cooldown
- **THEN** it enters wind-up on its first step and enters strike 20 steps later

### Requirement: Deterministic and within budget
The tactics stage SHALL be deterministic per seed and input list and SHALL keep one simulation step under 4 ms with every enemy of a stacks sector awake. It SHALL reuse its scratch buffers, steering vectors and rule context between steps.

#### Scenario: Same seed, same tactics
- **WHEN** two sims with seed 7 on the reference arena spawn the same mixed pack of 12 enemies and run the same 300 steps
- **THEN** every enemy has the same intent, position and velocity in both

#### Scenario: Step budget with a full sector awake
- **WHEN** every enemy of the Stacks floor is awake and the built game code runs 900 steps after 300 steps of warm-up
- **THEN** the mean step time is under 4 ms

### Requirement: Campaign chase around long walls
An awake mobile campaign enemy outside the local 60-step navigation field SHALL continue seeking the player using a shared longer route. This SHALL NOT wake unrelated packs or remove the range limit on ordinary navigation.

#### Scenario: An active pack loses the short route
- **WHEN** more than five enemies remain and a pursuing enemy has to move over 60 cells around walls
- **THEN** it can close on the player while ordinary navigation remains range limited
