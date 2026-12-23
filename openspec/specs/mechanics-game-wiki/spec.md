# mechanics-game-wiki Specification

## Purpose

Defines the player guide in `docs/wiki/` and the checks for its metadata, links, pictures and wording.

## Requirements

### Requirement: Classical lemma mechanics wiki with zero lore spoilers
`docs/wiki/` SHALL provide structured, frontmatter-annotated lemma articles covering all core Collex mechanics using canonical Collex terminology (Chassis Profile, Unit Level, Scrip) and zero campaign lore spoilers.

#### Scenario: Wiki check validates all lemma articles, links, and terminology rules
- **WHEN** `node scripts/wiki-check.ts` runs against `docs/wiki/`
- **THEN** all lemma files have valid frontmatter, zero broken internal links or missing media paths, and zero forbidden terminology violations
