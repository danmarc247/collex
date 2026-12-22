## Decision: first match wins, ordered list

- **Scored or tag-based rules.** More expressive, hard to read and hard to test.
- **Ordered rules, first match wins (chosen).** The player can read the list top to bottom; a test is one item and one expected result. The last rule is always an implicit "else show in full", so an empty list shows everything.

## Decision: view-only

The filter lives in the HUD and view layers. Putting it in `src/sim` would let it change drops and break determinism per seed (rule 4). A hidden drop is still a world entity with a pickup range, so the normal pickup command still works within range and consumes a bag slot. Gear requires a command under both the gameplay rulebook and first playable alpha specs. The editor says so.

## Decision: safety rules

A filter that hides an Artifact by mistake is worse than clutter. Tier 6, paradox affixes and the first item of a base are therefore never hidden. If the owner prefers full control, these three rules are one constant (`NEVER_HIDE`) in `lootFilter.ts` and the spec scenarios for them are the only things to change.
