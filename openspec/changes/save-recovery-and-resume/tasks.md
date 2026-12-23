# Tasks: Save recovery and resume

## 1. Storage

- [x] 1.1 Write the rolling copies per slot in `src/game/storage/copies.ts`
- [x] 1.2 Load the newest valid copy, or keep the raw data and report it to the title screen (depends: 1.1)
- [x] 1.3 Report failed writes to the HUD store
- [x] 1.4 Save on `pagehide` and on every floor change
- [x] 1.5 Remove the copies and the resume point when a character is created or deleted (depends: 1.1)
- [x] 1.6 Keep the floor seed during a Zone run, save killed spawn numbers and opened containers, and give nothing for them again (depends: 1.4)

## 2. Title screen

- [x] 2.1 Show the restored-copy message and the export or start-over choice (depends: 1.2)
- [x] 2.2 Resume the saved Zone and floor directly and offer return to the outpost through Pause (depends: 1.4)

## 3. Tests

- [x] 3.1 Tests for the scenarios Copy after five minutes, Slots stay apart, New character in a used slot, Restore a copy and Nothing readable (depends: 1.2, 1.5)
- [x] 3.2 Tests for the scenarios Storage full, Storage works again, Tab closed and Next floor (depends: 1.3, 1.4)
- [x] 3.3 End-to-end test for the scenarios Resume, No resume after death, No resume into the finale and Unfinished prologue (depends: 2.2)
- [x] 3.4 Update the `saves-settings` tests for the scenarios Round trip, Duplicate item ids, Level and XP survive and Invalid level or XP (depends: 1.2)
- [x] 3.5 Unit tests for the scenarios Reload does not farm, The rest still pays, Out and in again and Next run (depends: 1.6)

## 4. Finish

- [ ] 4.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.5)
