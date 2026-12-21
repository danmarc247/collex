## ADDED Requirements

### Requirement: Recovery shelf
When a floor is left by any way other than death, every item of tier 3 or higher on its ground SHALL move to a recovery shelf in the outpost. The shelf SHALL hold 12 items, drop the lowest tier first and then the oldest when full, and be saved. Taking an item SHALL be free. A new character SHALL start with an empty shelf.

#### Scenario: Item left behind
- **WHEN** a tier 4 item lies on the ground and the player goes to the next floor
- **THEN** the item is on the shelf at the next outpost visit with the same rolls

#### Scenario: Shelf full
- **WHEN** a tier 4 item arrives at a shelf with 12 items, one of them tier 3
- **THEN** the tier 3 item is removed

#### Scenario: Common items
- **WHEN** tier 1 items are left behind
- **THEN** they are not kept

#### Scenario: New character
- **WHEN** a character with items on its shelf is loaded and a new character is created
- **THEN** the shelf of the new character is empty

### Requirement: Mark junk by tier
The bag SHALL offer one action that marks all unlocked, unequipped items up to a chosen tier as junk, and one action that removes all marks. Locked items SHALL never be marked.

#### Scenario: Mark up to tier 2
- **WHEN** the bag holds tiers 1, 2, 3 and a locked tier 1
- **THEN** tiers 1 and 2 are marked, the tier 3 and the locked item are not

### Requirement: Buyback
The merchant SHALL offer the last 10 items sold for the price paid. The list SHALL last until the game is closed. Scrapped and salvaged items SHALL not appear.

#### Scenario: Sold by mistake
- **WHEN** an item is sold for 40 Scrip and bought back
- **THEN** it returns with the same rolls and Scrip is as before the sale

### Requirement: Selecting is not equipping
A single click or focus on a bag item SHALL select it and keep its details in place until another item is selected. Equipping SHALL need a double-click, the equip button or its key.

#### Scenario: Move to the lock button
- **WHEN** an item is selected and the pointer crosses other items on the way to the lock button
- **THEN** the lock applies to the selected item

### Requirement: Shared stash tab
One stash tab SHALL be the same for all operative slots. It SHALL be separate from the character's own stash, which a new character starts empty. It SHALL be reachable only after the prologue is finished. Moving an item SHALL be written for both sides before it is shown as done, so that no failure can duplicate or lose it.

#### Scenario: Hand over
- **WHEN** operative A puts an item in the shared tab and operative B opens the stash
- **THEN** B sees the item with the same rolls and can take it

#### Scenario: Write fails
- **WHEN** storing the shared tab fails during a move
- **THEN** the item is still in the bag and not in the tab
