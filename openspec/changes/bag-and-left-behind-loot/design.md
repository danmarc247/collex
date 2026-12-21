# Design: Bag care and left-behind loot

Skills: `game-systems`, `ui-input-accessibility`.

## Decision: a shelf instead of picking everything up

Automatic pickup of gear contradicts the owner's rule that gear is picked up by hand. The shelf keeps that rule and removes only the loss. Tier 3 as the limit keeps the shelf small.

## Decision: item ids in the shared tab

Item ids are unique per save only. An item gets a new id from the receiving save's counter when it is taken.
