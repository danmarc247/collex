## MODIFIED Requirements

### Requirement: Ordered restock
An ordered restock of the Outpost II merchant SHALL cost round(120 times (1 plus 0.15 times (restock level minus 1))) Scrip. The price SHALL stand beside the button with the Scrip icon. Without enough Scrip the order SHALL be refused, with the reason visible. The restock on arriving in the outpost SHALL stay free.

#### Scenario: Price by restock level
- **WHEN** the price is read at restock levels 1, 2, 5 and 10
- **THEN** it is 120, 138, 192 and 282 Scrip

#### Scenario: Paid restock
- **WHEN** the player orders a restock with 30 Scrip more than the price
- **THEN** 30 Scrip are left and the goods have changed

#### Scenario: Not enough Scrip
- **WHEN** the player orders a restock with one Scrip less than the price
- **THEN** the goods and the Scrip stay as they were

#### Scenario: Restock price shown and refused
- **WHEN** the panel is open with 119 Scrip at a price of 120
- **THEN** 120 stands beside the button with the Scrip icon, the button is disabled, and the panel says how much Scrip is missing
