## ADDED Requirements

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
