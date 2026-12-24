# route-query Specification

## Purpose

One routing system that answers how to get from here to there, for the map line and for travel to a waypoint.

## Requirements

### Requirement: One routing system
The game SHALL route click-to-move, enemy movement and the route line from the hex flow field of `src/sim/world/nav.ts`. It SHALL NOT build a navmesh, and `three-pathfinding` SHALL NOT be a dependency.

#### Scenario: No navmesh on level load
- **WHEN** a level is loaded
- **THEN** no navmesh zone is created, `src/engine/navigation/pathfinder.ts` does not exist and `package.json` has no `three-pathfinding`

#### Scenario: Click-to-move unchanged
- **WHEN** a right click sets a goal behind a wall 10 steps round the corner
- **THEN** the player walks the field's path exactly as before this change (same `snapshot()` hash after 300 steps of the same input list)

### Requirement: Route query
The sim SHALL offer `routeBetween(nav, field, x, z)` that returns the route from a world point to the goal of a filled field as a list of world points: the centres of the cells met by descending the field, from the cell of the start to the goal cell, reduced as the smoothing requirement says. It SHALL return an empty list when the start is outside the grid, unreachable or already in the goal cell.

#### Scenario: Open floor, straight line
- **WHEN** start and goal are 6 cells apart in a row on open floor
- **THEN** the route has 2 points (start cell centre and goal cell centre) after smoothing and its length is 6 x 1.074 m (hex width) = 6.44 m within 0.1 m

#### Scenario: Wall detour
- **WHEN** a wall of 5 cells stands between start and goal and the way round is 14 steps
- **THEN** the unsmoothed route has 15 points (14 steps plus the start), no point lies on a wall cell, and the route length is at least the length of the way round

#### Scenario: Unreachable
- **WHEN** the goal is in a closed room with no door
- **THEN** the route is empty

### Requirement: Route query is pure
`routeBetween` SHALL be pure: it SHALL NOT change the field, the nav grid or any trait, and SHALL import neither `three` nor the DOM.

#### Scenario: Pure
- **WHEN** the query runs 1000 times on one field
- **THEN** every result is equal and the field bytes are unchanged

### Requirement: Smoothing over walkable lines
After descending, the route SHALL be reduced by string-pulling: starting at the first point, a point SHALL be dropped when the segment from the last kept point to the next point is walkable on every sample taken each 0.279 m. A solid prop that has not been broken SHALL make its cell not walkable for this test, although it does not block line of sight.

#### Scenario: Corner kept
- **WHEN** the route turns a wall corner
- **THEN** the point at the corner cell is kept and the points before it on the straight stretch are dropped

#### Scenario: Prop in the way
- **WHEN** a solid crate stands on the straight segment between two points and its cell is not walkable
- **THEN** the middle point is kept, so the line passes round the crate

#### Scenario: Broken prop opens the line
- **WHEN** the crate is broken and the route is recomputed
- **THEN** the line may pass through its cell and the route has fewer points

### Requirement: Cost of a query
A route query SHALL cost one field fill per goal cell and one descent per call. The fill SHALL run only when the goal cell or the walkability changes; the descent SHALL run at most every 250 ms. On the largest grid of a sector (176 by 176 = 30,976 cells) the fill SHALL take at most 2 ms and a descent plus smoothing at most 0.3 ms on the reference machine of `GAME.md`, and no more than one fill SHALL run in a simulation step.

#### Scenario: Waypoint set once
- **WHEN** a waypoint is set and the player walks 40 steps without a prop breaking
- **THEN** one fill ran in total and at most 4 descents (every 15 steps)

#### Scenario: Two goals in a step
- **WHEN** the waypoint moves twice within one frame
- **THEN** only the last goal is filled

#### Scenario: Largest grid
- **WHEN** the budget benchmark runs on a 176 by 176 grid with 20 percent walls
- **THEN** the fill median is under 2 ms and the descent median under 0.3 ms

### Requirement: Minimap route line
When a waypoint is set, the minimap overlay and the radar SHALL draw the route from the player to the waypoint as a dashed hairline (1 px, 4 px dash, 3 px gap) in the waypoint colour, using a scratch field that is not the player's move field. The line SHALL be drawn only over revealed cells, SHALL end in the waypoint icon, and SHALL show no line when the route is empty. Reduced motion SHALL stop the dash animation (a static dash).

#### Scenario: Line to a waypoint
- **WHEN** the player sets a waypoint 40 cells away round a wall
- **THEN** the overlay shows a dashed line that follows the corridor, with no point on a wall cell

#### Scenario: Unreachable waypoint
- **WHEN** the waypoint is on a floor cell that no route reaches
- **THEN** no line is drawn and the legend line reads "NO ROUTE"

#### Scenario: Cleared
- **WHEN** the waypoint is cleared or reached within 0.45 m
- **THEN** the line disappears on the next frame

#### Scenario: Move field untouched
- **WHEN** the line is drawn while the player also click-moves
- **THEN** the player's own move field and goal are not modified

### Requirement: Travel to waypoint
The optional TRAVEL command SHALL set `actions.moveTo` to the pin. Travel SHALL clear the order on movement or combat input, an awake enemy within 10 m, a hit, a menu opening or arrival within 0.45 m. The pin SHALL remain after interruption until cleared or reached. Unreachable destinations and routes over 480 hex steps SHALL show "NO ROUTE" and issue no order.

#### Scenario: Travel and arrive
- **WHEN** the command is given with an empty sector around and a reachable waypoint 30 steps away
- **THEN** `moveTo` equals the waypoint, and within 260 simulation steps on a clear straight floor at normal walking speed the player stands within 0.45 m of it and `moveTo` is null

#### Scenario: Enemy wakes
- **WHEN** an enemy wakes within 10 m of the player during travel
- **THEN** `moveTo` becomes null at once and the route line stays

#### Scenario: Too far
- **WHEN** the waypoint is 500 steps away
- **THEN** the command shows "NO ROUTE" and `moveTo` stays null
