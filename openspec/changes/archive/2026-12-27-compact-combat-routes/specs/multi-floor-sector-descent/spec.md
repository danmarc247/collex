## MODIFIED Requirements

### Requirement: One-Way Forward Descent Gate and Sealing
On floors 1 through N-1, clearing all hostiles MUST open the One-Way Forward Descent Gate to floor k+1, and cleared floors MUST be permanently sealed behind Unit K-04. The gate SHALL open within six walkable hex steps of the player at the last fight. The same rule SHALL apply to extraction after the final boss.

#### Scenario: Opening Descent Gate and Sealing Cleared Floor
- **WHEN** remainingHostiles reaches 0 on floor k (where k < N)
- **THEN** the One-Way Forward Descent Gate opens, and stepping through seals floor k permanently against backtracking.


#### Scenario: Last fight far from the original gate
- **WHEN** the last hostile or the final boss falls far from the original gate
- **THEN** the open gate, interaction and map marker share one reachable location near the player and stay there

## ADDED Requirements

### Requirement: Final pack pursuit
The last five living enemies of a campaign floor SHALL seek the player along walkable routes even beyond ordinary wake range. The gate SHALL remain closed until the existing clear conditions are met.

#### Scenario: Last five pursue without waiving the full clear
- **WHEN** five enemies remain after a campaign fight
- **THEN** the survivors wake and have navigation to the player while the gate stays shut
