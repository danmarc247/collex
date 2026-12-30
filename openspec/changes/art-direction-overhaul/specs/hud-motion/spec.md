## MODIFIED Requirements

### Requirement: Panel entrance
A panel that opens SHALL come from the edge it belongs to, 24 px away, and up to nine blocks of its content SHALL follow each other by 10 ms each, rising 8 px and fading in over 160 ms. Everything SHALL end within 280 ms. Only position, size and opacity SHALL be animated, so that no frame needs a layout. The panel SHALL already be shown and interactive when the motion starts. Closing a panel SHALL end every movement in it at its final state and remove every helper element.

#### Scenario: Interactive at once
- **WHEN** a dialog opens
- **THEN** the dialog is visible and focusable on the same frame, before the motion ends

#### Scenario: Rapid toggling
- **WHEN** a dialog is opened, closed and opened again within 0.1 s
- **THEN** earlier movements are ended and only one entrance runs, leaving no stray inline styles when done

### Requirement: Test mode and reduced motion
In test mode (`?test=1`) all interface and character motion SHALL be skipped so that screenshots are deterministic. The panel entrance, the screen motion and every movement of a menu SHALL also be skipped when the HUD root has the reduced-motion class (the in-game setting) or the OS prefers reduced motion. The title, banner and streak motions SHALL be skipped for test mode and the OS preference.

#### Scenario: Test mode
- **WHEN** a dialog opens with `?test=1`
- **THEN** no motion starts and the started-count test hook stays 0

#### Scenario: Setting on
- **WHEN** the reduced-motion setting is on and a dialog opens
- **THEN** no part of the dialog moves

#### Scenario: Screen motion off
- **WHEN** the reduced-motion setting is on and a menu opens and closes
- **THEN** it appears and disappears at once, with no animation on the panel or the layer behind it

### Requirement: Screen motion
Every menu, dialog, service panel, conversation and full-screen map SHALL open from the edge it belongs to within 200 ms and SHALL go back there within 120 ms: menus of the flow and the world atlas from the top, what the action dock opens and conversations from below, counters of the outpost and the local map from the right. The dark layer behind it SHALL fade over the same times. When another panel opens, the first SHALL be gone at once without a closing motion.

#### Scenario: Menu opens
- **WHEN** a menu opens while motion is allowed
- **THEN** it moves in from its edge within 200 ms and is focusable from the first frame

#### Scenario: Title screen
- **WHEN** the title screen appears and later closes
- **THEN** it appears with its own choreography and closes with the shared motion

### Requirement: Swappable screen motion
The look of the screen motion SHALL be one named style that can be replaced in one place, without a change to any menu. Every style SHALL open within 200 ms and close within 150 ms and SHALL follow the reduced-motion rules. The default style SHALL be the edge; the address parameter `motion` SHALL try another known style, and an unknown name SHALL keep the default. *Reduce flashing* SHALL use the fade and SHALL leave out every tint of a changed value.

#### Scenario: Other style
- **WHEN** the active style is changed to the fade
- **THEN** every panel opens and closes with the fade, still closes at once for the game, and no panel travels

#### Scenario: Style from the address
- **WHEN** the address contains `motion=fade`, an unknown style or no style
- **THEN** the fade, the edge and the edge are used

### Requirement: Closing is motion only
A closing panel SHALL count as closed from the first frame: it gives the focus back and takes neither pointer input nor key presses while it leaves.

#### Scenario: Menu closes
- **WHEN** a menu closes while motion is allowed and nothing else opens
- **THEN** it is closed for the game at once, stays on screen while it leaves, takes no pointer input, and is gone after 120 ms

#### Scenario: Reopened while closing
- **WHEN** a menu is opened again before its closing motion has ended
- **THEN** it is shown and interactive at once and only the opening motion runs
