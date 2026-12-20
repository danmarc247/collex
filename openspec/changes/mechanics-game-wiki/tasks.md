# Tasks: Mechanics-Only Game Wiki

- [ ] 1.1 Create `docs/wiki/index.md` and core mechanics lemma articles (`combat.md`, `chassis-profiles.md`, `items-and-rarities.md`, `augmentations.md`, `enemy-affixes-and-scaling.md`, `zones-and-clearance.md`, `outpost-services.md`, `controls-and-ui.md`)
- [ ] 1.2 Convert milestone UI & gameplay screenshots to WebP under `docs/wiki/media/` via `sharp` and link them in relevant lemmas (depends: 1.1)
- [ ] 1.3 Implement `scripts/wiki-check.ts` (`npm run wiki:check`) and unit test `tests/unit/workflow/wikiCheck.test.ts` validating links, frontmatter, media sizes, and terminology rules (depends: 1.1, 1.2)
