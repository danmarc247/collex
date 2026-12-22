# Proposal: Mechanics-Only In-Repo Game Wiki (`docs/wiki/`)

## Why

Players and contributors need a clear, classical lemma-based reference explaining every Collex game mechanic (combat, Chassis Profiles, rarity & affixes, Augmentations, Entropy/Compliance, Zone Clearance, Hubs, Controls & UI) without spoiling campaign lore (maximum: light diegetic hints). Structuring it cleanly under `docs/wiki/` with automated link/asset validation (`wiki:check`) also prepares it to be surfaced later inside an in-game Wiki modal.

## What Changes

1. **Classical Lemma Structure (`docs/wiki/`):** Index + dedicated lemma articles (`combat.md`, `chassis-profiles.md`, `items-and-rarities.md`, `augmentations.md`, `enemy-affixes-and-scaling.md`, `zones-and-clearance.md`, `outpost-services.md`, `controls-and-ui.md`) with zero lore spoilers and consistent Collex terminology (using Chassis Profile, Unit Level, Scrip, Alloy & Bolts).
2. **Compressed WebP Screenshots (`docs/wiki/media/*.webp`):** Milestone-captured screenshots converted via `sharp` (`<= 80 KB` each) illustrating HUD, Map/Waypoints, Unified Character/Inventory Sheet, and Skill Configurator.
3. **Lightweight Drift & Link Guard (`scripts/wiki-check.ts` / `npm run wiki:check`):** Validates internal markdown links, image paths, terminology bans (no `"class"` / `"classes"` / franchise names), and metadata frontmatter for future in-game modal loading.
