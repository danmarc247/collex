## Approach

Identify repair sites in the five existing outposts and write a short crew response per site. Connect elective repairs to existing contract milestones and local saves.

## Verification

Test clock independence, map passability, skipped contracts and old saves. Keep all state local to the character.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- Each of the five outposts has one repair site at an existing landmark. The footprint and every walkable cell stay the same.
- A finished replay earns one repair. The player picks the site at that outpost. There is no price, timer or upkeep.
- Progress is a list of repaired sites and a count of unspent repairs. No wall-clock time is stored or read.
- Crew responses are short written lines that fit the voice of each operator.
