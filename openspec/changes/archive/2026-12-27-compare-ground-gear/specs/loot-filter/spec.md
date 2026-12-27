## ADDED Requirements

### Requirement: Compare gear before pickup
During campaign combat a full equipment label SHALL indicate an empty slot or a gain in projected DPS, integrity or armor. Hover and focus SHALL expose the signed differences including tradeoffs. Comparable drops SHALL remain individually selectable after combat. Comparisons SHALL leave inventory, filter decisions, skills and pickup behavior unchanged. When more labels qualify than fit, visible tier 4–6 gear, empty slots and projected gains SHALL take precedence over ordinary duplicates.

#### Scenario: Compare a replacement
- **WHEN** a player hovers or focuses a full label for wearable gear
- **THEN** the comparison shows projected combat changes against current equipment and refreshes after a swap

#### Scenario: A late relic in a crowded room
- **WHEN** fourteen ordinary duplicate labels already qualify and a relic is visible
- **THEN** the relic receives a label while the cap stays at fourteen and hidden drops stay hidden
