## MODIFIED Requirements

### Requirement: One-click sector deployment
In live play the atlas SHALL send the same commands as the outpost gates, close on departure and preserve the current page. It SHALL restrict Zone deployment to the correct outpost and honor Zone, operator and finale requirements. Once all 15 campaign Zones are cleared, it SHALL deploy any of them from any outpost as an ordinary replay. With `?dev=1`, it SHALL allow inspection of any node by setting the scene and tileset query parameters while preserving unrelated parameters.

#### Scenario: Deploy to a Sector III zone
- **WHEN** a developer selects a Sector III Zone with `?seed=7&dev=1`
- **THEN** the destination has `scene=foundry`, the chosen tileset, seed 7 and the developer override

#### Scenario: Live gate deployment
- **WHEN** a character at Outpost III, IV or V selects an unlocked Zone in that Sector
- **THEN** the atlas sends the gate command for that Zone without a page reload

#### Scenario: Unsigned transfer
- **WHEN** an operator still has to sign a transfer after the Sector is clear
- **THEN** the next Outpost remains locked until the operator signs

#### Scenario: Last gate
- **WHEN** an Outpost V character meets the last outstanding finale condition with the atlas open
- **THEN** the finale becomes available and deployment uses the current story facts

#### Scenario: Replay from any outpost
- **WHEN** a character with 15 cleared Zones at Outpost V selects a Sector I Zone
- **THEN** the atlas deploys it directly, without a stop at Outpost-04
