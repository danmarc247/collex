# Tasks: Bag care and left-behind loot

## 1. Simulation

- [ ] 1.1 Move left-behind items of tier 3 and up to the recovery shelf and save it
- [ ] 1.2 Add commands for junk by tier and buyback
- [ ] 1.3 Add the shared stash tab with safe two-sided writes and new item ids on taking

## 2. Interface

- [ ] 2.1 Show the shelf in the outpost and tell the player when something arrived (depends: 1.1)
- [ ] 2.2 Add selection, equip button, junk by tier and buyback to the bag and merchant (depends: 1.2)
- [ ] 2.3 Show the shared tab in the stash (depends: 1.3)

## 3. Tests

- [ ] 3.1 Unit tests for the scenarios Item left behind, Shelf full, Common items and New character (depends: 1.1)
- [ ] 3.2 Unit tests for the scenarios Mark up to tier 2 and Sold by mistake (depends: 1.2)
- [ ] 3.3 Browser test for the scenario Move to the lock button (depends: 2.2)
- [ ] 3.4 Tests for the scenarios Hand over and Write fails (depends: 1.3)

## 4. Finish

- [ ] 4.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4)
