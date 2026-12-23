## Context
Follow [AGENTS.md](../../../../AGENTS.md) and game-systems, ui-input-accessibility and test-strategy.

## Goals / Non-Goals
Prevent repeatable resale gains while preserving loot value. Leave shop prices intact.

## Decisions
In src/sim store optional integer ceilings on items and validate on load. Use one pure quote function for transactions and src/game previews. Snapshot limits before a successful mutation. No src/engine changes.

## Risks / Trade-offs
Legacy stock retains its value. Coordinate item fields with signature relics. Test restocks and all standings at levels 5, 10, 15, 20 and 30.

## Open Questions
Confirm how Alloy and Cipher Keys convert to Scrip under discounts before implementation. Check that Common scrap cannot itself fund a profitable cycle.
