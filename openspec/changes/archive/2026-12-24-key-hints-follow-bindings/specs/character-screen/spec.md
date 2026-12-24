## MODIFIED Requirements

### Requirement: Slot cards
Each of the six slots SHALL have a card with the slot name, the item name, item level, item picture and tier pips, and the tier name for screen readers, so tier is never shown by colour alone. The details of the inspected item SHALL show for each affix its value, its lowest and highest roll at the item's level and a range bar with a mark at the rolled value. An empty slot SHALL read EMPTY.

#### Scenario: Range bar
- **WHEN** a level 11 chest has a retention affix (8 to 20, growth 0.15) rolled at 35
- **THEN** its bar in the item details spans 20 to 50 and the mark sits at 50 % of the bar

#### Scenario: Paradox affix
- **WHEN** a paradox affix is shown
- **THEN** its bar spans 2 to 3.5 times the scaled maximum and the row is marked PARADOX
