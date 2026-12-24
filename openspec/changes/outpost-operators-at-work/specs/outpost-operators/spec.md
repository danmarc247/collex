## ADDED Requirements

### Requirement: Operators work at their stations
Each operator of Outpost-04 SHALL alternate between a working loop that fits its station and the idle loop of its file. A round SHALL last 15 to 21 seconds, 72 % of it work, with a change of 0.8 seconds, and SHALL depend only on the view time, the seed of the level and the operator.

#### Scenario: Joints move
- **WHEN** an operator is in view for 20 seconds and the player is far away
- **THEN** spine, head, right upper arm and both forearms turn by more than 0.05 rad

#### Scenario: Work and rest
- **WHEN** an operator is watched for a minute
- **THEN** it works more than half of the time, rests more than a tenth of it, and the change takes no jump

#### Scenario: Different start
- **WHEN** the start times of the three operators of an outpost are compared for seeds 1 to 50
- **THEN** no two lie within one second, and the same seed gives the same times

#### Scenario: Work fits the station
- **WHEN** the operators at the supply post, the optics bench and the records desk work
- **THEN** the first compares two pads, the second plugs a probe in and out and the third taps on a tablet, and no hand moves by more than 0.2 m along one axis

#### Scenario: Held things stay whole
- **WHEN** an arm moves
- **THEN** hand, cuff, forearm and what the hand holds move as one piece

### Requirement: Attention for the player
An operator or staff member SHALL stop working and turn to the player who is within 4.5 m, which includes every talk at the station, and SHALL go back to work when the player leaves.

#### Scenario: Player comes near
- **WHEN** the player stands within 3 m for 3 seconds and then leaves
- **THEN** the operator faces the player, its forearms rest, and it works again afterwards without a jump

### Requirement: Staff of Outposts II to V in sight
The staff at the shop, the bench and the records desk of Outposts II to V SHALL stand beside the station on free floor and work in bouts. No station SHALL have two people of this kind.

#### Scenario: Staff in sight
- **WHEN** Outposts II to V are built
- **THEN** each of the three people stands at least 0.25 m clear of the side of the station, on a cell a person can walk on

#### Scenario: Staff works
- **WHEN** the shop of each of these outposts is in view for 18 seconds
- **THEN** head and right forearm of its person move

#### Scenario: Different start of the staff
- **WHEN** the start times of the three people of an outpost are compared
- **THEN** no two lie within one second

#### Scenario: One person per station
- **WHEN** Outpost I is built
- **THEN** its stations get no staff besides their operators

### Requirement: Calm and cheap
With reduced motion an operator or staff member SHALL keep a still pose, and only its head SHALL turn to the player. The motion SHALL stop while the figure is out of view. An outpost SHALL need at most 2 draw calls more than before. The simulation SHALL not know of any of this.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on
- **THEN** no joint moves while the player is away, and only the head turns when the player comes near

#### Scenario: Staff with reduced motion
- **WHEN** reduced motion is on in Outpost II
- **THEN** no joint of the person at the shop moves, and only the head turns when the player comes near

#### Scenario: Out of view
- **WHEN** the camera looks away for 5 seconds
- **THEN** no joint moves, and the work goes on when the operator is seen again

#### Scenario: Draw calls
- **WHEN** an operator of Outpost-04 is drawn
- **THEN** it is at most two meshes, where it was four before
