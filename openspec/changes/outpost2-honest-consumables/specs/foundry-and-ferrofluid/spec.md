## MODIFIED Requirements

### Requirement: Outpost Hub Foundry Operations
The simulation MUST provide an Outpost Hub `hub_foundry` supporting NPC operator interactions, restock tier upgrades, and equipment repair stations. Its supply counter MUST sell only consumables that have an effect.

#### Scenario: Hub operator interaction and restock tier progression
- **Given** player is in `hub_foundry` with initial restock tier 1
- **When** player interacts with the supply NPC and spends resource credits
- **Then** restock tier advances to 2, repairs cost less and the MK-II heat shield can be calibrated

#### Scenario: Full stim pouch
- **Given** player carries the maximum number of stims
- **When** player buys a Slag-Guard Stim
- **Then** the purchase is refused and the Scrip stays
