# debug-view Specification

## Purpose

Expose diagnostic information and controls during play.

## Requirements

### Requirement: Opening the debug view
Debug SHALL open and close with 0, F9 or DBG [0] once revealed. Escape and Hide SHALL close it. The dialog SHALL show the build label and capture gameplay input.

#### Scenario: Reveal and toggle
- **WHEN** a player taps 0 three times quickly during play outside test mode
- **THEN** the button appears and the next 0 or F9 opens the menu. Tab remains available for focus navigation.

#### Scenario: Autoplay shortcut
- **WHEN** Debug is revealed and the player presses 9 during play, even with Debug closed
- **THEN** autoplay toggles once. Key repeat, modified shortcuts and text entry do not trigger it.

#### Scenario: Production build
- **WHEN** a production build starts without `?debug=1`
- **THEN** the button stays hidden and F9 and 9 stay inactive until reveal

#### Scenario: Test mode
- **WHEN** the game runs with `?test=1` and F9 is pressed
- **THEN** the view stays closed and the trigger button is hidden

#### Scenario: Escape closes first
- **WHEN** the view is open over other overlays and Escape is pressed
- **THEN** the debug view closes before anything else

### Requirement: Tabs
The view SHALL open on SANDBOX / SUMMON with REVIEW next to it. It SHALL also offer AUTO-PLAY, LIVE STATE, LIBRARY LAB, BEADS, OPENSPEC, INK GRAPH, INSPECTOR, 16 TILESETS, 5 OUTPOSTS, ENEMY ECOLOGY, TEXTURES & SHADERS, ASSET GALLERY, VFX CATALOG, ITEM ICONS and GLYPHS. A log line at the bottom SHALL show the last command result. On compact displays the tabs SHALL scroll horizontally to leave room for the active panel.

#### Scenario: Default tab
- **WHEN** the view is opened the first time
- **THEN** the sandbox tab is active

#### Scenario: Log after command
- **WHEN** a sandbox button is pressed
- **THEN** the log line shows the message returned by the game and a click sound plays

#### Scenario: No game binding
- **WHEN** a button is pressed and the HUD has no debug handler
- **THEN** the log reads "No live game binding"

### Requirement: Sandbox commands
After character selection the sandbox tab SHALL queue simulation commands for enemies, items, currencies, vitals, meters, events and scene deployment. Summon counts SHALL be limited to 1 to 30 and spawn on walkable ground 3.2 to 6.7 m (packs over 5: 3.5 to 10 m) around the player.

#### Scenario: Command list
- **WHEN** the sandbox tab is read
- **THEN** it offers: summon one stand-in, runner, enforcer, heretic or drone, an elite enforcer, an understudy boss; packs of 5 stand-ins, 15 runners, 10 drones, 3 elite heretics; clear all enemies; drop an item of each tier 1 to 6; equip a tier 4 weapon of each class (halberd, baton, shotgun, rifle, proptool); grant 500 Scrip, 50 Tape or 20 Redactions; add one character level; full heal with maximum stims; compliance +35, friction +35, reset meters; paint burst of 16; open the exit; deploy to tenement or foundry

#### Scenario: Swarm
- **WHEN** SWARM x15 is pressed
- **THEN** 15 awake runners spawn on walkable cells around the player and the log reads "Summoned 15x RUNNER"

#### Scenario: Item tier
- **WHEN** DROP T6 is pressed
- **THEN** a tier 6 item drops and the log names it

#### Scenario: Meters clamp
- **WHEN** compliance +35 is pressed at compliance 80
- **THEN** compliance is 100

#### Scenario: Grant multiple levels
- **WHEN** a level 1 character with 31 XP receives three sandbox levels
- **THEN** each level grants the current XP threshold, leaving the character at level 4 with 31 XP. Further requests stop at level 30

#### Scenario: Deploy from the title
- **WHEN** a deploy button is pressed on the title screen
- **THEN** the title stays open, the log asks the player to select a character and no deployment is queued

### Requirement: Game-side commands
Besides the simulation commands the view SHALL send: toggle god mode (message "God Mode ENABLED" or "DISABLED"), toggle the stats overlay, trigger the collapse sequence only after character selection, trigger the zone entry fly-by, force the interface decay to 1 and restore automatic decay.

#### Scenario: Fly-by
- **WHEN** the zone entry fly-by is triggered
- **THEN** the camera starts its fly-by at the current hero position without sending a simulation command

#### Scenario: God mode
- **WHEN** TOGGLE GOD MODE is pressed twice
- **THEN** the log reads ENABLED, then DISABLED

#### Scenario: Decay override
- **WHEN** FORCE MAX UI DECAY is pressed and then AUTO UI DECAY
- **THEN** the interface shows its highest decay, then returns to the computed value

### Requirement: Live state tab
The LIVE STATE tab SHALL show the build label, active scene and place (with the forced tileset if any), the player's hex and world coordinates, quality tier, fps, compliance, friction and kills, updated live while the tab is open, plus an MP3 loop control (load a local audio file, stop) and a project progress list.

#### Scenario: Live position
- **WHEN** the player moves while the tab is open
- **THEN** the hex and world coordinates change

#### Scenario: Stop loop
- **WHEN** STOP LOOP is pressed
- **THEN** the music loop stops and the track label updates

### Requirement: Atlas tabs
The 16 TILESETS tab SHALL list every zone with palette swatches, floor, wall, chasm, enemy treatment and mode, and a LOAD ZONE button that reloads the page with scene and tileset set; the 5 OUTPOSTS tab SHALL do the same for hubs with LOAD HUB.

#### Scenario: Reference tabs
- **WHEN** the other tabs are opened
- **THEN** ENEMY ECOLOGY lists per tileset the swarm, core, heavy and elite groups and the boss, LIBRARIES lists loaded packages by layer with version, role and data flow, and TEXTURES & SHADERS lists the surface sets and the pipeline features with LIVE or COMING SOON

#### Scenario: Load a zone
- **WHEN** LOAD ZONE of a Sector III zone is pressed
- **THEN** the page reloads with scene=stacks and that tileset

#### Scenario: Library grouping
- **WHEN** the libraries tab is opened
- **THEN** libraries are grouped under their layer headings with counts

### Requirement: Debug quick start
Debug SHALL offer a labelled one-click slot 1 replacement and immediate access to campaign destinations, review rooms, level grants and class presets.
#### Scenario: Start from title
- **WHEN** Debug is selected
- **THEN** only slot 1 is replaced with the default profile and play opens with the console
#### Scenario: Test a build
- **WHEN** a class and level 1, 5, 10, 15, 20, 27 or 30 preset is clicked
- **THEN** the live hero receives that class and level, only one tier 1 weapon without affixes at 1 or representative gear otherwise, and up to four eligible actions
#### Scenario: Travel
- **WHEN** a destination is selected
- **THEN** the matching hub, zone or review opens without campaign gate requirements

### Requirement: Template characters can finish the Zone of their level
Every template character of the Debug console SHALL be able to finish the hardest campaign Zone whose level
is not above its own, and the level 30 templates the finale, using only actions a player has. The level 1
templates SHALL do so with nothing equipped but the tier 1 weapon of their class.

#### Scenario: A template finishes its Zone
- **WHEN** a scripted player enters the Zone of its level with an unchanged template character
- **THEN** it clears all floors, defeats the Zone boss and leaves through the exit within three attempts

#### Scenario: Every class wins
- **WHEN** the full set is played
- **THEN** all three classes finish the Zone at each of the levels 1, 5, 10, 15, 20, 27 and 30

#### Scenario: The same run repeats
- **WHEN** the same template enters the same Zone twice with the same seed
- **THEN** both runs take the same number of steps and end the same way

### Requirement: Autoplay wears useful finds
Autoplay SHALL collect reachable gear when there is room, fill empty slots and equip combat upgrades without changing the chosen weapon class or discarding inventory.

#### Scenario: An upgrade falls
- **WHEN** a bot collects usable gear that improves its loadout
- **THEN** it equips the item through the same command as manual play and retains any replaced piece

#### Scenario: Gear cannot help
- **WHEN** an item is weaker, would change weapon class or cannot fit
- **THEN** autoplay keeps its current gear and does not repeatedly attempt an impossible pickup

### Requirement: Autoplay follows campaign gates
Debug autoplay SHALL follow the campaign from the prologue through the final fight with normal gate checks, ordinary dialogue choices and floor retries.

#### Scenario: An outpost needs clearance
- **WHEN** a bot returns to an outpost
- **THEN** it deploys the next open uncleared zone or visits the operator needed for onward travel

#### Scenario: The final gate opens
- **WHEN** the story and level requirements are met
- **THEN** the bot enters the finale, chooses the fight and stops after the ending
