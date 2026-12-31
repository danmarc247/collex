# Campaign equipment payout

Measured 31 December 2026 on the local build. The sample uses seeds 1–24, a fresh hub character, and the full-clear fixture in `tests/unit/fixtures/campaignRun.ts`. It defeats every placed enemy and the zone boss on every floor that has one. It collects equipment counts directly from drops, including items a real player might leave behind. It excludes chests, vendors, crafting and optional contracts. It does not model partial clears or bags already holding items.

Each seed clears the fifteen zones in order. The story sample then fights the Pale Sovereign at level 30 and zero Friction on the same loot stream. It counts equipment on the ground, including items left for the recovery shelf. The five replay samples branch after the fifteen regular zones, without equipping the ending reward. The final row combines the two level 25+ first clears with those five replays, weighted equally by run. A zero is an observed count.

| Zone | Items | Common | Uncommon | Rare | Epic | Legendary | Artifact |
|---|---:|---:|---:|---:|---:|---:|---:|
| Corroded Noir | 25.50 | 4.46 | 20.04 | 0.00 | 1.00 | 0.00 | 0.00 |
| Subdeck Media | 35.04 | 5.21 | 28.83 | 0.00 | 1.00 | 0.00 | 0.00 |
| Cyanotype Vault | 44.62 | 6.50 | 36.25 | 0.88 | 1.00 | 0.00 | 0.00 |
| Sodium Lightbox | 27.00 | 3.12 | 0.83 | 22.04 | 0.00 | 1.00 | 0.00 |
| Ferrofluid Forge | 36.12 | 3.83 | 1.58 | 29.71 | 0.00 | 1.00 | 0.00 |
| Amber Dew | 45.67 | 4.58 | 2.04 | 36.62 | 1.42 | 1.00 | 0.00 |
| Bloom Gallery | 27.92 | 16.71 | 6.33 | 3.08 | 0.79 | 1.00 | 0.00 |
| Triptych Monolith | 36.29 | 19.88 | 10.33 | 3.92 | 1.17 | 1.00 | 0.00 |
| Polarized Prism | 45.88 | 23.00 | 15.58 | 5.12 | 1.17 | 1.00 | 0.00 |
| White Void | 28.71 | 12.71 | 9.75 | 3.79 | 1.21 | 1.25 | 0.00 |
| Schematic Vellum | 38.29 | 15.08 | 14.67 | 4.92 | 2.00 | 1.62 | 0.00 |
| Frost Monolith | 47.96 | 16.42 | 20.29 | 6.58 | 2.92 | 1.75 | 0.00 |
| Splintered Web | 29.58 | 10.46 | 10.92 | 3.71 | 1.92 | 2.42 | 0.17 |
| Astrolabe Abyss | 26.29 | 7.88 | 10.67 | 3.08 | 1.50 | 2.79 | 0.38 |
| Synaptic Cortex | 26.33 | 7.29 | 10.83 | 3.17 | 1.79 | 2.71 | 0.54 |
| Pale Sovereign | 3.04 | 0 | 0 | 0 | 0 | 2.00 | 1.04 |
| Replay · Corroded Noir | 21.83 | 0.08 | 14.29 | 3.92 | 2.42 | 0.46 | 0.67 |
| Replay · Sodium Lightbox | 25.96 | 0.79 | 1.38 | 19.83 | 1.79 | 1.58 | 0.58 |
| Replay · Triptych Monolith | 25.83 | 7.33 | 10.88 | 3.96 | 1.50 | 1.38 | 0.79 |
| Replay · Schematic Vellum | 24.96 | 7.67 | 9.71 | 3.42 | 1.96 | 1.58 | 0.62 |
| Replay · Synaptic Cortex | 27.25 | 7.58 | 10.04 | 4.29 | 1.96 | 2.58 | 0.79 |
| All level 25+ zones | 25.49 | 5.52 | 9.68 | 5.95 | 1.85 | 1.87 | 0.62 |

The 168 level 25+ clears ranged from 20 to 35 drops with an average of 25.49. A fresh bag has 40 slots. The 24 campaigns produced 26 Artifacts in the zones, 24 guaranteed on story victory and one from the normal boss roll. That is 51 in 24 runs, or 2.125 per campaign. Seven runs saw one, ten saw two, six saw three and one saw six. Free roam uses only the ordinary boss table. Refusing the fight gives no pair, even if the player later wins in free roam.

## One equipment roll

Percentages below come from `computeDynamicRarityDistribution` at zero Friction with campaign kill enabled. A kill can yield nothing, several rolls or a higher guaranteed reward. Some enemies keep the better of multiple rolls. These percentages apply before the sector floors, dry-spell protection, bonus relics and the Sovereign's separate first-defeat payout.

| Level | Rank | Common | Uncommon | Rare | Epic | Legendary | Artifact |
|---:|---|---:|---:|---:|---:|---:|---:|
| 25 | Ordinary | 47.72 | 36.40 | 9.99 | 3.86 | 1.33 | 0.70 |
| 25 | Elite | 44.90 | 37.86 | 10.39 | 4.01 | 1.38 | 1.46 |
| 25 | Foundry elite | 33.78 | 45.50 | 12.49 | 4.82 | 1.66 | 1.75 |
| 25 | Boss | 15.00 | 54.78 | 15.03 | 5.81 | 2.00 | 7.37 |
| 30 | Ordinary | 43.80 | 38.00 | 11.00 | 4.50 | 1.80 | 0.90 |
| 30 | Elite | 40.62 | 39.52 | 11.44 | 4.68 | 1.87 | 1.87 |
| 30 | Foundry elite | 28.63 | 47.50 | 13.75 | 5.62 | 2.25 | 2.25 |
| 30 | Boss | 15.00 | 52.44 | 15.18 | 6.21 | 2.48 | 8.69 |

## Elite density


Collex pays each eligible elite individually. That explains the abrupt decline from 36.62 Rares in Amber Dew to 3.08 in Bloom Gallery. Changing elite density would also change combat. No such adjustment is included in this measurement.
