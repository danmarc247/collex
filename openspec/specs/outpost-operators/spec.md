# outpost-operators Specification

## Purpose

The people who run the stations of the five outposts: how they look, work, rest and turn to the player, which station models they stand beside, and how the player opens a station through them.

## Requirements

### Requirement: Operators work at their stations
Each operator SHALL alternate between a working loop that fits its station and the idle loop of its file. A round SHALL last 15 to 21 seconds, 72 % of it work, with a change of 0.8 seconds, and SHALL depend only on the view time, the seed of the level and the operator.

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
An operator SHALL stop working and turn to the player who is within 4.5 m, which includes every talk at the station, and SHALL go back to work when the player leaves.

#### Scenario: Player comes near
- **WHEN** the player stands within 3 m for 3 seconds and then leaves
- **THEN** the operator faces the player, its forearms rest, and it works again afterwards without a jump

### Requirement: One set of stations for all outposts
Shop, vending machine, bench, prop table, records desk and dubbing booth of every outpost SHALL be the station models, and shop, bench and records desk SHALL have the operators of Outpost-04 to the left of them. Outposts II to V SHALL show surfaces, lamps, coats and visors in the colours of their Sector. The gate SHALL stay a kit piece. The models SHALL need no more room than the pieces they replace, and SHALL be loaded before the loading screen lifts.

#### Scenario: Models in every outpost
- **WHEN** Outposts II to V are built
- **THEN** each of the six stations is a model at its place, at most 1.25 m to each side and 0.9 m to front and back, and all six are one drawing

#### Scenario: One drawing for all stations
- **WHEN** the files of the station models are compared
- **THEN** each has one material, and all hold the same pictures

#### Scenario: Nothing inside the models
- **WHEN** the view of Outpost III is built
- **THEN** it has a console of its own only at the gate, and none at the places of the six models

#### Scenario: Colours of the Sector
- **WHEN** the records desk and its operator are drawn in all five outposts
- **THEN** no two outposts show the same colours

#### Scenario: Staff works
- **WHEN** the people of Outposts II to V are in view for 20 seconds
- **THEN** head and right forearm of each move

#### Scenario: Files match the level
- **WHEN** the file list of each outpost is compared with the files its views request
- **THEN** the list contains every one of them, and nothing is requested afterwards

### Requirement: Staff can be clicked everywhere
Each person at a station of any outpost SHALL be a target of the pointer for that station, with the speech-bubble cursor and the walk to the station of `hud-widgets`.

#### Scenario: Click the staff
- **WHEN** the pointer is on the person at the shop, the bench or the records desk of Outposts II to V
- **THEN** the click means that station, and a click three metres beside it means none

### Requirement: Crew apart from the operators
In Outpost-04 the crew that walks SHALL have its places and ways more than 2.8 m away from the operators and less than 5 m from the station it belongs to, so that no station seems to have two people.

#### Scenario: Apart from the operators
- **WHEN** the places and ways of the three named crew members of Outpost-04 are compared with the operators
- **THEN** none comes closer than 2.8 m

### Requirement: Calm and cheap
With reduced motion an operator SHALL keep a still pose, and only its head SHALL turn to the player. The motion SHALL stop while the figure is out of view. The stations of an outpost SHALL need at most two drawings, one for the models and one for the gate, and the models SHALL not be drawn while none is in view. The simulation SHALL not know of any of this.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on
- **THEN** no joint moves while the player is away, and only the head turns when the player comes near

#### Scenario: Out of view
- **WHEN** the camera looks away for 5 seconds
- **THEN** no joint moves, and the work goes on when the operator is seen again

#### Scenario: Draw calls
- **WHEN** an operator is drawn
- **THEN** it is one mesh, where it was four before

#### Scenario: Models out of view
- **WHEN** the camera looks at the gate of Outpost IV and no other station is in view
- **THEN** the mesh of the models is not drawn, and it is drawn again when a station comes into view
