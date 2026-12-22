## MODIFIED Requirements

### Requirement: Outpost Hub Foundry Operations
The simulation MUST provide an Outpost Hub `hub_foundry` supporting NPC operator interactions, restock tier upgrades, and equipment repair stations. Its supply counter MUST sell only consumables that have an effect of their own, and MUST say what the current and the next restock tier give.

#### Scenario: Hub operator interaction and restock tier progression
- **Given** player is in `hub_foundry` with initial restock tier 1
- **When** player interacts with the supply NPC and spends resource credits
- **Then** restock tier advances to 2, repairs cost less and the MK-II heat shield can be calibrated

#### Scenario: Consumable without an effect of its own
- **Given** an item is not in the catalogue of the supply counter
- **When** a purchase of it is requested
- **Then** the purchase is refused and the Scrip stays

#### Scenario: Restock tier text
- **Given** player is at the supply counter with restock tier 2
- **When** the panel opens
- **Then** it names the repair discount and the best heat shield of tier 2 and of tier 3
