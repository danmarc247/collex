## MODIFIED Requirements

### Requirement: Outpost Hub Foundry Operations
The simulation MUST provide an Outpost Hub `hub_foundry` supporting NPC operator interactions, restock tier upgrades, and equipment repair stations. Its supply counter MUST sell only consumables that have an effect of their own, and MUST say what the current and the next restock tier give. It MUST sell coolant vials from restock tier 1 and traction cleats from tier 2. Both MUST work without a key, and each use MUST take one away.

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

#### Scenario: A coolant vial prevents overheating
- **Given** the player carries a coolant vial in a Zone of Sector II
- **When** the heat reaches the limit
- **Then** one vial is gone, the heat falls by 80 and the rig does not overheat

#### Scenario: Cleats on a ferrofluid pool
- **Given** the player carries traction cleats
- **When** the player steps onto a ferrofluid pool
- **Then** one pair is gone and the drift is 60 % smaller for 30 seconds

#### Scenario: Nothing is used without need
- **Given** the player carries both items
- **When** the heat stays below the limit and the floor does not slip
- **Then** both counts stay as they are

#### Scenario: The counter explains the items
- **Given** the player is at the supply counter
- **When** the panel opens
- **Then** each item shows its effect, when it works, its price, how many the player holds and why it cannot be bought
