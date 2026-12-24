# slow-game-notice Specification

## Purpose

When and how the game offers a lower graphics quality because it runs slowly. The player always decides.

## Requirements

### Requirement: Offer lower quality to a slow game
Outside test mode the game SHALL offer lower graphics quality when play stays below 20 frames per second for 10 seconds. Loading, a hidden tab, an open menu or panel and the ending SHALL NOT count and SHALL start the 10 seconds again. The game SHALL offer it once per session, also across a reload of the tab.

#### Scenario: Slow for ten seconds
- **WHEN** play draws a frame every 60 ms
- **THEN** the offer comes after 10 to 11 seconds

#### Scenario: Fast enough
- **WHEN** play draws a frame every 50 ms or faster for 60 seconds
- **THEN** there is no offer

#### Scenario: A good second in between
- **WHEN** 9 slow seconds and 2 seconds at 60 frames per second take turns
- **THEN** there is no offer

#### Scenario: Not played
- **WHEN** the level loads, the tab is hidden, the game is paused or a panel is open
- **THEN** those frames do not count

#### Scenario: Once per session
- **WHEN** the offer was made and the tab is loaded again
- **THEN** a slow game makes no second offer

### Requirement: The player decides
The offer SHALL name the tier: Low above Low, Minimal on Low. The quality SHALL change only when the player accepts; the game then saves, reloads and goes on with the same character. On Minimal the notice SHALL name hardware acceleration in the browser settings instead.

#### Scenario: Yes
- **WHEN** the player presses LOWER QUALITY in a notice that offers Low
- **THEN** the quality setting is Low and the game restarts once

#### Scenario: Not now
- **WHEN** the player presses NOT NOW
- **THEN** the setting stays as it was and the notice does not come back

#### Scenario: Next tier
- **WHEN** the game runs on ultra, high, mid, low or minimal
- **THEN** the offered tier is low, low, low, minimal or none

#### Scenario: Lowest tier
- **WHEN** the game is slow on Minimal
- **THEN** the notice names hardware acceleration and has only a button to close it

### Requirement: A calm notice for every input
The notice SHALL appear over running play without motion and SHALL take neither focus nor input from play. While it is unanswered the pause menu SHALL hold the same question, reachable by keyboard and controller, and RESUME SHALL keep the first focus.

#### Scenario: Play goes on
- **WHEN** the notice appears during play
- **THEN** it lies inside the picture and play keeps its input and focus

#### Scenario: Controller
- **WHEN** the player opens the pause menu and moves to LOWER QUALITY with the controller
- **THEN** the confirm button accepts the offer

#### Scenario: Keyboard
- **WHEN** the player opens the pause menu with the notice unanswered
- **THEN** RESUME has the focus and the arrow keys reach NOT NOW
