# mechanics-game-wiki Specification

## Purpose

Defines the player guide in `docs/wiki/` and the checks for its metadata, links, pictures and wording.

## Requirements

### Requirement: Classical lemma mechanics wiki with zero lore spoilers
`docs/wiki/` SHALL provide structured, frontmatter-annotated lemma articles covering all core Collex mechanics using canonical Collex terminology (Chassis Profile, Unit Level, Scrip) and zero campaign lore spoilers.

#### Scenario: Wiki check validates all lemma articles, links, and terminology rules
- **WHEN** `node scripts/wiki-check.ts` runs against `docs/wiki/`
- **THEN** all lemma files have valid frontmatter, zero broken internal links or missing media paths, and zero forbidden terminology violations

### Requirement: Progressively expanded in-game Field Guide overlay
The game SHALL provide an in-game Field Guide overlay (`guide`, default binding `KeyH`, accessible from Play and Pause) backed directly by `docs/wiki/*.md`. Entries SHALL unlock monotonically as the player reaches corresponding stages or encounters mechanics, display unread indicators until opened, offer a `"Show all entries"` toggle, and emit a subtle non-modal `"NEW GUIDE ENTRY"` status pill during normal play while bypassing progressive hiding and suppressing pills in `?test=1`.

#### Scenario: Field Guide unlocks entries progressively from deterministic gameplay signals
- **GIVEN** a fresh Prologue run (Stage 0) progressing through Outpost-04 (Stage 1) and post-Zone-1 combat (Stage 2)
- **WHEN** `evaluateGuideProgress()` runs at each milestone
- **THEN** only baseline controls are unlocked initially, and combat, items, outpost services, zones, augmentations, chassis profiles, and enemy affixes unlock monotonically as each milestone is reached

#### Scenario: Field Guide overlay tracks unread entries, supports show-all, and suppresses pills in test mode
- **GIVEN** the in-game Field Guide HUD overlay and unlock toast pill
- **WHEN** a new entry unlocks during normal play versus `?test=1`
- **THEN** normal play increments the unread badge and shows a non-modal pill that clears on read, `"Show all entries"` reveals locked entries on demand, and `?test=1` unlocks all entries silently with zero pills
