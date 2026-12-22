## MODIFIED Requirements

### Requirement: Tier 5/6 Paradox Rewards and Ending Transition
The game SHALL grant Tier 5/6 Paradox reward payouts upon defeating the Pale Sovereign and execute the final ending sequence transition. A victory SHALL lead back to Outpost V and into free roam; there are no credits and no summary screen.

#### Scenario: Granting Tier 5/6 Paradox rewards on boss defeat
- **Given** the Pale Sovereign defeat event,
- **When** simulation processes the victory reward tick,
- **Then** player inventory receives high-tier Paradox modules and permanent stat catalysts.

#### Scenario: Triggering final ending transition sequence
- **Given** the Pale Sovereign is defeated and its rewards are paid,
- **When** the player leaves the arena through its gate,
- **Then** the player stands in Outpost V in free roam, and neither credits nor a summary screen are shown.
