## ADDED Requirements

### Requirement: People in working clothes
Each named operator and each of the six who walk about in Outpost-04 SHALL have a body of their own, dressed for the work, with at most 3,500 triangles, no texture inside the file, at least five surfaces and one accent light colour. The crew that walks SHALL be told apart from the camera of the game by outline alone. All of the crew together SHALL be one drawing, beside the one for the beacons above them.

#### Scenario: Body of a person
- **WHEN** the files of all operators and of the crew are read
- **THEN** each holds one mesh within these limits

#### Scenario: Crew told apart from above
- **WHEN** the outlines of two of the six crew members are drawn from the camera of the game and laid over each other
- **THEN** they differ in at least a quarter of their joint area

#### Scenario: Cost of the crew
- **WHEN** seven people with their beacons are drawn
- **THEN** they take two draw calls

### Requirement: One family of deck suits
The five operators and the walking crew SHALL wear one family of worn, sealed suits without a visible face, with baked maps beside the file. The job of each SHALL show through one large shape that nobody else has, with one lamp and one colour of its own. Two or three hard shells per person SHALL be polished, so that lamps travel over them. People far from the player SHALL cost less.

#### Scenario: Maps of the suits
- **WHEN** the files of the people in deck suits are read
- **THEN** each near version has a place on its maps, and the maps of the walking crew lie on one sheet with a row per person

#### Scenario: Far people cost less
- **WHEN** a person of the walking crew is more than 13 m from the player, or the quality tier draws no detail
- **THEN** a version of at most 700 triangles without a place on the maps is drawn, in the same drawing as the others

### Requirement: The crew works, looks up and trails its lines
While a person of the walking crew stands, it SHALL do its work: the sweeper sweeps, the courier heaves the load, the runner reads the left wrist, Pell checks the vessels, Solis reads through the lens, Kroll listens. Work SHALL fade in and out and SHALL stop while the person walks, is startled or has the player within 2.2 m. A head SHALL turn to a player who is near. Hoses, straps and loose lines SHALL follow the body a little late. With reduced motion nobody works and nothing swings. No clip is downloaded for this.

#### Scenario: The crew works while it stands
- **WHEN** a person of the crew stands and the player is far away
- **THEN** its work begins from rest, moves trunk, head or hands without a jump, and the feet stay where they are

#### Scenario: Heads turn to the player
- **WHEN** the player comes within 3.6 m of a person of the crew and does not stand behind it
- **THEN** its head turns to the player by at most one radian, and turns back when the player is gone

#### Scenario: Loose ends follow late
- **WHEN** a person sets off, turns or stops
- **THEN** what hangs from the suit lags behind, swings past its rest at most half a radian and comes to rest

### Requirement: Each post has its person
Pell Hargreave SHALL have the shop of every outpost. Maren Solis SHALL have the bench of Outposts I, III and V and Marguerite Okonkwo-Bell that of II and IV. Vesper Kroll SHALL have the records desk of Outpost I and Philippa Marrow that of II to V.

#### Scenario: Who works where
- **WHEN** the people at shop, bench and records desk of the five outposts are listed
- **THEN** each post has the person named above, and each of the five persons has a body of their own

### Requirement: Nobody works behind a lamp
No lamp of an outpost SHALL stand on the line from the camera of the game to the person at shop, bench or records desk while the player talks to them. A lamp SHALL still light each of these posts. No lamp SHALL reach into the walk of the crew below head height.

#### Scenario: Whole person in view
- **WHEN** the player stands before shop, bench and records desk of the five outposts
- **THEN** no lamp hides any part of the 15 people between knees and crown from the camera

#### Scenario: Post stays lit
- **WHEN** the nearest lamp of each of these posts is measured
- **THEN** person and station lie within 60 % of its reach

#### Scenario: Free walk
- **WHEN** the walks of the crew are laid beside the lamps of the five outposts
- **THEN** no part of a lamp below 2.1 m comes closer than 0.3 m to one of them

## MODIFIED Requirements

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
- **WHEN** Pell Hargreave, Maren Solis, Marguerite Okonkwo-Bell, Vesper Kroll and Philippa Marrow work
- **THEN** Pell compares two pads, Solis plugs a probe in and out, Marguerite does the same in an open lamp head, Kroll taps on a tablet and Philippa stamps a ledger, and no hand moves by more than 0.2 m along one axis

#### Scenario: Held things stay whole
- **WHEN** an arm moves
- **THEN** hand, cuff, forearm and what the hand holds move as one piece

### Requirement: One set of stations for all outposts
Shop, vending machine, bench, prop table, records desk and dubbing booth of every outpost SHALL be the station models, and shop, bench and records desk SHALL have to the left of them the person whom the story puts there. Outposts II to V SHALL show surfaces, lamps, coats and visors in the colours of their Sector. The gate SHALL stay a kit piece. The models SHALL need no more room than the pieces they replace, and SHALL be loaded before the loading screen lifts.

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
