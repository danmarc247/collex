## MODIFIED Requirements

### Requirement: Tier 5 and 6 paradox rewards SHALL trigger ending transition
The game SHALL grant Tier 5/6 Paradox reward payouts on the first defeat of the Pale Sovereign per character. Only the story fight SHALL start the ending transition. Subsequent defeats SHALL use ordinary boss loot. Leaving the arena after victory SHALL return the player to Outpost V in free roam without automatically opening credits or a summary screen.

#### Scenario: Granting Tier 5/6 Paradox rewards on boss defeat
- **Given** the first Pale Sovereign defeat event for this character,
- **When** simulation processes the victory reward tick,
- **Then** player inventory receives high-tier Paradox modules and permanent stat catalysts.

#### Scenario: Triggering final ending transition sequence
- **Given** completion of the final boss countdown and reward payout,
- **When** the end sequence state triggers,
- **Then** the closing dialogue plays, the ending is saved at once, and the character returns to Outpost V for free roam without credits or a summary screen.
