## ADDED Requirements

### Requirement: Show the booked Scrip loss
The death screen SHALL show the exact positive Scrip loss booked for this death and omit the line for zero loss.

#### Scenario: Paid death
- **WHEN** death deducts 120 Scrip
- **THEN** the screen shows “Lost: 120 Scrip” once and Redeploy remains reachable at 640 × 360

#### Scenario: Free death after a paid death
- **WHEN** the next death costs zero Scrip
- **THEN** the screen contains no loss line
