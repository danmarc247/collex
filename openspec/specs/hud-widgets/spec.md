# hud-widgets Specification

## Purpose

Show what the player can do and their current state: action dock, bars, nameplates, subtitles, loot labels, conversations and panels beside the game.

## Requirements

### Requirement: Controls hint strip
A strip along the bottom edge SHALL list ten hints, by default "LMB move / attack", "RMB or Shift+LMB attack", "WASD move", "Space dodge", "F interact", "Q stim", "I inventory", "Z/X or MMB rotate", "Wheel zoom" and "Esc pause", with the keys bound now. It SHALL be hidden from screen readers, SHALL disappear after the first movement or the first open panel, and SHALL be hidden when the window is 600 px high or less.

#### Scenario: Normal window
- **WHEN** the window is 900 px high during play
- **THEN** all ten hints show

#### Scenario: Short window
- **WHEN** the window is 560 px high
- **THEN** the strip is not displayed

#### Scenario: Rebound key
- **WHEN** `interact` is bound to `KeyG`
- **THEN** the strip says "G interact"

### Requirement: Health and energy bars
The top line of the dock SHALL show health and energy as bars with "current/max" beside them and a progressbar role. Current health SHALL be rounded up, current energy down. The dock SHALL NOT write the names of the bars, except in the finale; pointing at a bar and its accessible name SHALL give the name, which follows the decay state.

#### Scenario: Half health
- **WHEN** hp is 37.2 of 80
- **THEN** the text is "38/80" and aria-valuenow is 47

#### Scenario: Decayed label
- **WHEN** the interface decay changes the label set
- **THEN** the names of the bars change while the values stay

### Requirement: Stats overlay
A GPU, CPU and FPS performance overlay (stats-gl) SHALL be mounted at the bottom right, 12 px from both edges, visible at start, and SHALL be absent in test mode; it SHALL toggle through the debug view action "toggle_stats" or the `stats:toggle` bus event.

#### Scenario: Normal boot
- **WHEN** the game starts without `?test=1`
- **THEN** the overlay is shown and updated every frame

#### Scenario: Test mode
- **WHEN** the game starts with `?test=1`
- **THEN** no overlay element exists and toggle returns false

### Requirement: FPS readout
A small "N fps" text SHALL appear beside the minimap only when the game option showFps is on and the smoothed rate is above 0.

#### Scenario: Option off
- **WHEN** showFps is off
- **THEN** the element is hidden

#### Scenario: Option on
- **WHEN** showFps is on at 59.6 fps
- **THEN** the text reads "60 fps"

### Requirement: Enemy nameplates

An enemy within 14 m of the player SHALL have a nameplate with its level in the colour of its threat and its health, anchored 2.05 m above ground (2.4 m for elites). Only elites SHALL show a name, which starts with ELITE. Casters and shielded enemies SHALL have a second bar that fills while their next attack gets ready. At most 12 nameplates SHALL show, chosen by priority, without covering each other or the minimap. The enemy nameplate setting SHALL hide them.

#### Scenario: Full health

- **WHEN** a common enemy at full health is 10 m away
- **THEN** its nameplate shows with a full bar

#### Scenario: Name

- **WHEN** a common enemy and an elite stand within 14 m
- **THEN** only the nameplate of the elite shows a name

#### Scenario: Far enemy

- **WHEN** an enemy is more than 14 m away
- **THEN** it has no nameplate

#### Scenario: Crowd

- **WHEN** 20 enemies stand within 14 m
- **THEN** at most 12 nameplates show

### Requirement: Boss bar

While a boss on the floor is awake or hurt, a panel at the top centre SHALL show the name of that boss, its level, health, stagger, phase and state, at any distance and also when enemy nameplates are off. It SHALL hide when the boss is gone. The panel SHALL be the only health bar of a boss. The colour of the level SHALL show how far the boss is above or below the level of the player, as on the nameplates.

#### Scenario: Boss fight

- **WHEN** a boss has 60 percent health
- **THEN** the health bar is filled to 60 percent

#### Scenario: Name

- **WHEN** the bosses of two campaign Zones are fought
- **THEN** each panel shows the name of that Zone's boss

#### Scenario: Boss dead

- **WHEN** the boss dies
- **THEN** the panel is hidden

#### Scenario: One bar

- **WHEN** a boss is awake next to the player, with nameplates on or off
- **THEN** the panel shows it and no nameplate does

#### Scenario: Level

- **WHEN** a player of level 10 fights a boss of level 13
- **THEN** the panel shows `LV 13` in the colour of a dangerous enemy

### Requirement: Barks
A bark event SHALL show "speaker" and "line" in a stack above the hotbar when the Subtitles setting is on. Each row SHALL last 6 s, or 3.5 s when further lines wait, and outside a fight at most 2 rows SHALL show, 1 in a low window, so that the stack ends below the player's figure and leaves the floor around it in view. No line SHALL be dropped.

#### Scenario: Five barks
- **WHEN** five barks arrive within 2 s outside a fight at 1920x1080
- **THEN** the first 2 rows are shown, and the next 2 take their places after 3.5 s

#### Scenario: Boss line
- **WHEN** a boss calls for help or gives up the chase
- **THEN** the row names it as the boss bar does, not by its internal kind

#### Scenario: Subtitles off
- **WHEN** the setting is off and a bark arrives
- **THEN** no row is created and the stack is hidden

### Requirement: Loot labels
An item drop within 14 m of the focus SHALL show a label with the item name, its tier name and tier pips in the tier colour, at 0.9 m above ground, at most 14 at a time; the border SHALL be dashed for tier 1, solid for tiers 2 and 3 and double from tier 4.

#### Scenario: Relic drop
- **WHEN** a tier 4 relic lies 5 m away
- **THEN** its label has a double border and its name

#### Scenario: Far drop
- **WHEN** a drop lies 20 m away
- **THEN** it has no label

### Requirement: Floating texts
Floating numbers and pickup texts SHALL use pooled elements that are reused, hidden when released, and positioned by a translate in pixels; a new text SHALL play a 0.16 s pop-in. `feedback-effects` defines which events spawn them; damage numbers in the world are in `world-combat-text`.

#### Scenario: Reuse
- **WHEN** a text expires and another spawns in the same frame
- **THEN** the same element is reused and no node is added

#### Scenario: Pop
- **WHEN** a new text first appears
- **THEN** it carries the class float-new for the pop animation

### Requirement: Readable subtitles
Subtitles SHALL show the speaker name that conversations show; stage directions SHALL show no speaker. While no station panel is open, the subtitle stack SHALL be at least 260 px wide, or as wide as the window less 24 px when that is smaller.

#### Scenario: Small window
- **WHEN** a line of ten words is spoken in windows 1024, 800, 600 and 360 px wide
- **THEN** the box is at least 260 px wide, stays inside the window and takes at most 4 lines

#### Scenario: Speaker names
- **WHEN** the Pale Sovereign speaks and a stage direction follows
- **THEN** the first line shows THE PALE SOVEREIGN and the second shows no speaker

### Requirement: Status chips show only relevant states
The HUD SHALL draw an ailment, passive or zone chip only while its state is relevant, and SHALL draw an unlocked passive that is neither active nor cooling down without a box.

#### Scenario: Nothing to report
- **WHEN** no ailment, passive or zone hazard is present
- **THEN** no status chip takes any space

#### Scenario: Quiet passive
- **WHEN** a passive is unlocked but idle and another passive is active
- **THEN** the idle chip has a transparent border and the active chip has an accent border

### Requirement: HUD regions do not overlap
During play the currencies, place name, clearance panel, boss panel, prologue banner, minimap, status chips, subtitles and action dock SHALL NOT overlap each other or leave the viewport at 1280x720, 1920x1080 and 640x360.

#### Scenario: Busy combat
- **WHEN** ailments, passives, a kill streak, subtitles, a prompt and floor status are shown together
- **THEN** no two of these regions overlap and each lies inside the viewport

#### Scenario: Boss encounter
- **WHEN** the boss panel is shown
- **THEN** it sits below the place name without covering it

### Requirement: Compact clearance panel
The clearance panel SHALL take no space for badges that are not shown and SHALL be at most 56 px high when it shows only the clearance bar.

#### Scenario: Plain clearance
- **WHEN** only the clearance percentage and remaining count are shown
- **THEN** the panel is at most 56 px high

### Requirement: Button sizes and focus
Small buttons SHALL be visibly smaller than normal buttons, and keyboard focus SHALL be shown by an outline without the filled hover style.

#### Scenario: Small button
- **WHEN** a normal and a small button are rendered
- **THEN** the small button is lower and has less padding

#### Scenario: Focused button
- **WHEN** a button has keyboard focus and is not hovered
- **THEN** it shows an outline and keeps its resting background

### Requirement: Refused actions answer

Pressing a control that is disabled or cannot be paid for, or the stim slot without a stim, SHALL show a refusal for 180 ms (border colour, and a shake unless motion is reduced) and play the `deny` sound. It SHALL change nothing else.

#### Scenario: Empty stim slot

- **WHEN** the player clicks the Q slot with 0 stims
- **THEN** the slot shows the refusal, `deny` plays and no command is sent

### Requirement: Title screen controls are reachable
The title screen SHALL keep the character slots, Settings and Credits reachable and its content uncut at 1280x720 and 640x360, with text of at least 12 px, and SHALL NOT blur the live canvas behind it.

#### Scenario: Short window
- **WHEN** the title screen is open at 640x360
- **THEN** every character slot, Settings and Credits can each be scrolled fully into view

#### Scenario: Standard window
- **WHEN** the title screen is open at 1280x720
- **THEN** all content fits without scrolling

### Requirement: Station panels keep subtitles readable
While a station panel is open the HUD SHALL hide the minimap column behind it and SHALL place subtitles beside the panel.

#### Scenario: Vendor speaks
- **WHEN** a station panel is open and a subtitle is shown at 1280x720
- **THEN** the subtitle does not overlap the panel

### Requirement: Subtitles do not cover dialogue
While a conversation panel is open the HUD SHALL show no subtitle. A line that the panel shows SHALL NOT show again as a subtitle; other waiting lines SHALL go on after the panel closes.

#### Scenario: Conversation with subtitles
- **WHEN** a conversation with several lines opens while subtitles are shown at 1280x720, 1920x1080 or 640x360
- **THEN** no subtitle is shown and the top of the panel, with its close button, stays on screen

#### Scenario: Told once
- **WHEN** the panel shows one of two waiting lines and is closed
- **THEN** only the other line shows as a subtitle

### Requirement: Menu backdrop leaves the dock alone
While a menu is open the HUD SHALL dim the world behind it and SHALL NOT dim the action dock.

#### Scenario: Menu open
- **WHEN** the inventory is open
- **THEN** the backdrop is drawn and the action dock is painted above it

### Requirement: Readable finale rewards

The finale SHALL keep the closing conversation clear of reward text and allow each visible reward to be identified and selected independently.

#### Scenario: Closing conversation has priority
- **WHEN** the Pale Sovereign falls and the closing conversation is open
- **THEN** loot labels, rarity banners and the boss victory banner remain hidden until dismissal

#### Scenario: Several rewards drop together
- **WHEN** the conversation closes with combat text enabled and three legendary items at the same location
- **THEN** one “3 × LEGENDARY DROP” banner appears above the victory banner, each item has a separate selectable label and none of these overlap

### Requirement: Side panels leave title and dock free
A station panel SHALL start below the place title and end above the action dock at every HUD scale, and SHALL scroll its content inside. While it is open, the key hint SHALL be hidden. In windows up to 780 pixels wide or 440 pixels high the panel MAY use the full height.

#### Scenario: Long panel at 1280x720
- **WHEN** a station panel with more content than fits is open at 1280x720 with a HUD scale of 1, 1.25 or 1.5
- **THEN** it overlaps neither the place title nor the action dock, and its content scrolls

#### Scenario: Small window
- **WHEN** a station panel is open at 640x360
- **THEN** it uses the full height of the window

### Requirement: Unified Single-Bar Action and 4-Skill Dock
The HUD SHALL render core combat actions (`LMB`, `RMB`, `SPC`), the 4 configurable skill slots (`1`–`4`), Stim (`Q`), and compact inventory/skill-loadout utility buttons (`I`, `K`) inside a single horizontal dock in `zone-bc` with an integrated top vitals rail. A click on `Q`, `I` or `K` SHALL act as the key does. The skill slots are specified in `item-skill-bar`.

#### Scenario: Core actions and 4 configurable skills share one horizontal row
- **WHEN** the HUD mounts in playing mode
- **THEN** all core action slots, skill slots `0..3`, stim slot, and `[I]`/`[K]` utility buttons render inside one `.action-dock` container in `zone-bc` with total dock height `<= 68px` at standard desktop scale before high-resolution zoom

#### Scenario: Skill slot displays cooldown, energy insufficiency, and empty-slot configurator trigger
- **WHEN** a configurable skill slot has `energyCost` greater than current player energy
- **THEN** the slot sets `data-insufficient-energy="true"` and displays its energy cost badge
- **AND** clicking an empty skill slot invokes the Skill Loadout Configurator intent (`toggleSkillLoadout`)

### Requirement: Dock weapon class name
The `LMB` slot of the dock SHALL name the equipped weapon class (SONIC, BATON, CANNON, RIFLE or LIGHT, and UNARMED without a weapon).

#### Scenario: Weapon name

- **WHEN** a shotgun is equipped
- **THEN** the first slot reads CANNON

### Requirement: Dock dodge slot dimming
The `SPC` slot of the dock SHALL dim while energy is below the cost of a dodge or the dodge cools down.

#### Scenario: Low energy

- **WHEN** energy is one below the cost of a dodge
- **THEN** the dodge slot is dimmed

### Requirement: Dock inventory badge
The badge on `I` SHALL show the number of carried items only when it is above 0.

#### Scenario: Empty bag

- **WHEN** the player carries no items
- **THEN** the badge on `I` is hidden

### Requirement: Deduplicated Stims and Compact Peripheral Chrome
The HUD SHALL render the Stim counter once on the unified dock's `Q` slot (preserving `[data-testid="hud-stims"]`), render currencies in a single horizontal ticker row in `zone-tl`, and apply `data-hud-context="hub" | "combat"` for context-aware idle dimming that is disabled under `high-contrast-telemetry`.

#### Scenario: Single stim counter updates in place
- **WHEN** simulation state updates `stims` count to `4`
- **THEN** exactly one `[data-testid="hud-stims"]` element exists in the HUD and displays `4`

#### Scenario: High-contrast skin disables idle auto-fade
- **WHEN** the active UI skin is `high-contrast-telemetry`
- **THEN** `--ui-hud-idle-opacity` resolves to `1` so no peripheral HUD element dims below full opacity

### Requirement: Hub place nameplates
The playing HUD SHALL display click-through names for on-screen hub stations. Gameplay settings SHALL persist the visibility mode independently of enemy labels.

#### Scenario: Always by default
- **WHEN** a player with new or legacy settings enters a hub
- **THEN** all visible stations have names without hovering or approaching

#### Scenario: On hover or nearby
- **WHEN** the player selects the contextual mode
- **THEN** only stations under the pointer or in interaction range show names, and the choice survives reload

#### Scenario: Leave the hub
- **WHEN** the player enters a combat zone
- **THEN** no hub nameplates remain

### Requirement: Hub characters and conversations
The HUD SHALL identify moving crew and station operators under the same visibility option and explain dialogue controls without offering conversations with ambient crew.

#### Scenario: Recognize the crew
- **WHEN** a crew member moves through Outpost-04
- **THEN** their name follows them and contextual mode reveals it on hover or proximity

#### Scenario: Start or finish a talk
- **WHEN** a player approaches an operator station and opens a conversation
- **THEN** the prompt names the operator and the dialogue explains reply selection, postponement and continuation as applicable

### Requirement: Click a hub operator
The player SHALL be able to identify a talkable character by a speech-bubble cursor and left-click their model to use the corresponding station.

#### Scenario: Talk at the station
- **WHEN** a player hovers and clicks a staffed character in reach
- **THEN** a speech bubble indicates the action and the existing station interaction opens once

#### Scenario: Approach an operator
- **WHEN** the player clicks a distant roaming operator
- **THEN** the hero walks to that operator's station and interacts on arrival

#### Scenario: Ambient crew
- **WHEN** the pointer is over a non-interactive crew member or leaves the hub
- **THEN** no talk cursor or character interaction is offered

### Requirement: Setting of a talk
The conversation panel SHALL show every line of a talk, at most four per page, with a Continue button that turns the page and closes a talk without choices. The title SHALL name the speaker. A name SHALL stand in front of a line only on a page with more than one speaker, and there only where the speaker changes. Narration SHALL carry no name and SHALL have its own style, also when it stands inside a spoken line.

#### Scenario: One speaker on the page
- **WHEN** all spoken lines of a page belong to Anselm Tern
- **THEN** the title names Anselm Tern and no line carries the name

#### Scenario: The speaker changes
- **WHEN** a page holds a line of K-04, two lines of Anselm Tern with narration between them, and another line of K-04
- **THEN** the first line, the first line of Anselm Tern and the last line carry a name, the others do not

#### Scenario: Narration inside a spoken line
- **WHEN** the line "Somebody sealed this interlock a long time ago, he says softly. All I have to do is leave it untouched." is shown
- **THEN** "he says softly." has the style of narration, and no letter of the line is changed

### Requirement: One story line during a fight
While an awake enemy is within 18 m of the player, or a boss still stands, at most one subtitle row SHALL show, directly above the action bar and outside the middle of the screen. The other lines SHALL wait in the order they came.

#### Scenario: One line during a fight
- **WHEN** four barks arrive while an enemy fights the player, at 1280x720 or 1100x620
- **THEN** one row is shown, less than 24 px above the action bar and in the lowest 30 percent of the window

#### Scenario: The fight pauses
- **WHEN** lines wait and no enemy is awake near the player any more
- **THEN** the waiting lines appear, in order, and at 1100x620 and 1280x720 no row reaches the player's figure

#### Scenario: A fight begins
- **WHEN** a fight begins while several rows show
- **THEN** the first one stays, and those that could not be read yet show again later

### Requirement: The boss bar gives way to the boss
While the boss stands behind its bar in the picture, the bar SHALL turn see-through with a soft change, or at once with reduced motion. Its text SHALL keep a contrast of at least 4.5 to 1, also over a white floor. It SHALL turn solid again when the boss has left. The HUD SHALL NOT read layout in every frame for this.

#### Scenario: Boss behind the bar
- **WHEN** the boss walks behind the bar and out again
- **THEN** the bar is see-through while the boss is behind it, and solid afterwards

#### Scenario: Readable over white
- **WHEN** the bar is see-through over a white floor
- **THEN** each text of the bar has a contrast of at least 4.5 to 1

#### Scenario: No layout reads
- **WHEN** the boss moves for 100 frames and the layout stays the same
- **THEN** the place of the bar is not measured again

### Requirement: Chip for lost armor
While an enemy effect lowers the hero's armor, the HUD MUST show a chip beside the ailment chips with a sign, the word ARMOR, the share lost and the seconds left. It MUST NOT blink or move. The loss and its chip MUST end when the time is up, on death and when the hero enters another place. The character sheet SHALL keep showing the full armor of the build.

#### Scenario: Slam of the Slag Brute
- **WHEN** a slam has lowered the armor and 144 steps are left
- **THEN** the chip reads ARMOR −35% 2.4s, and it is gone once no step is left

#### Scenario: Death and another place
- **WHEN** the hero dies or enters another Zone or an Outpost while armor is lowered
- **THEN** hits meet the full armor again and the chip is gone at once

#### Scenario: Armor chip in every window
- **WHEN** burn, poison, shock and lost armor show together at 640 x 360, 1280 x 720, 1440 x 900, 1920 x 1080 and 3840 x 2160, and at text sizes 0.85 to 1.3
- **THEN** every chip is readable in full, inside the window and without covering another chip or the dock

#### Scenario: Sheet during a slam
- **WHEN** the character sheet is open while armor is lowered
- **THEN** it shows the same armor as before the slam

### Requirement: Progressive onboarding disclosure
The HUD and Outpost-04 interactions SHALL introduce systems gradually across four stages (`0` prologue, `1` first Outpost-04 arrival before Zone 1 clear, `2` after Zone 1 clear, `3` full systems / `?test=1` / Debug / veteran saves).

#### Scenario: Test mode is at full systems
- **WHEN** the game runs with `?test=1`
- **THEN** the onboarding stage is `3` (full systems)

### Requirement: Stage 0 HUD disclosure
During Stage 0 the HUD SHALL hide unused currencies, empty skill slots, compliance/friction bars, and bulk-junk inventory tools, and limit keybind hints to core movement/attack/dodge/inventory controls.

#### Scenario: Prologue hides late-game HUD chrome
- **WHEN** a new character starts at Stage 0 in the prologue corridor
- **THEN** currencies, compliance/friction meter, and bulk-junk toolbar are hidden and only core controls are hinted

### Requirement: Stage 1 first-arrival guidance
During Stage 1, first-arrival intro conversations with Vesper Kroll and Pell Hargreave SHALL advance guidance without auto-opening the Bounty Board or Merchant modal, non-guided Outpost-04 station nameplates SHALL defer to proximity/hover during `shiftIntro`, and manually opening the Merchant panel SHALL hide empty Sell sections and present a compact starter view.

#### Scenario: First Outpost-04 vendor and supervisor talks do not hijack with modals
- **WHEN** a Stage 1 character completes Kroll's first briefing or Pell's arrival greeting during `shiftIntro`
- **THEN** no Bounty Board or Merchant modal auto-opens, and guidance advances cleanly to the next contact

### Requirement: Focused NPC interactions
Long passages SHALL break between lines at a reading budget of 180 characters, retaining a longer individual line intact. The panel SHALL show at most three replies at once and retain original choice IDs. Multi-section vendors SHALL show only one service at a time. Stock previews SHALL offer up to three items before expansion.

#### Scenario: Focused replies
- **WHEN** a player turns to more replies
- **THEN** shortcuts select visible answers by their original IDs

#### Scenario: Dense dialogue
- **WHEN** successive lines exceed the reading budget
- **THEN** they appear on separate pages

#### Scenario: Vendor services
- **WHEN** another vendor section opens
- **THEN** the previous section collapses
