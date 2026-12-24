## MODIFIED Requirements

### Requirement: Ambient crew
Each hub SHALL hold 2 to 4 bystanders chosen by seed (count = 2 + seed mod 3), each with a role from `sweeper`, `courier`, `smoker` and a place of its own inside the hub. A bystander SHALL stroll and rest in turns within 1.2 m of that place, at walking speed, with random numbers of its own stream. It SHALL stand still for a player it sees within 2.5 m. Bystanders SHALL take no damage, have no collision and follow the perception rules.

#### Scenario: Count by seed
- **WHEN** hubs are generated for seeds 3, 4 and 5
- **THEN** they hold 2, 3 and 4 bystanders (3 mod 3 = 0, 4 mod 3 = 1, 5 mod 3 = 2)

#### Scenario: Loop
- **WHEN** a hub runs 3600 steps with the player far away
- **THEN** every bystander has walked and rested, never moved faster than 1.4 m/s, never left the 1.2 m around its place and always stood on walkable ground

#### Scenario: Player at the entrance
- **WHEN** the player stands at the entrance for 1200 steps
- **THEN** every bystander strolls

#### Scenario: Player close
- **WHEN** a bystander sees the player 2 m away
- **THEN** it stands still and turns to the player until the player leaves

#### Scenario: No collision
- **WHEN** the player walks through a bystander
- **THEN** the player's speed is unchanged
