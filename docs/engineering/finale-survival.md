# Finale survival and pacing

Measured on 23 December 2026 against game code at `56ee4494`. Reproduce with
`FINALE_SURVIVAL=1 npm test -- finaleSurvival.measure --reporter=verbose`.
The [measurement](../../tests/unit/playthrough/campaign/finaleSurvival.measure.test.ts)
prints one JSON row per weapon and seed for each experiment. The ordinary suite runs one mortal clear
and two deliberately underlevelled retry cases.

## Mortal campaign bot

All 20 runs reached the exposed core on the first attempt. No one died or used a stim. The lowest
observed health was 77.8%, well above the bot's 40% healing threshold. These runs give little evidence
about a human player's survival under pressure.

The bot starts at the twelve operatives with full health, five stims and six generated tier 3 items
at the gate level of 30. It dodges marks, uses skills and can equip upgrades. Direct arena entry skips
the campaign economy, story gate and opening conversation. Each attempt stops on death, an exposed
core or 900 seconds. A death uses normal respawn and re-entry with the Sovereign checkpoint if reached.
The two retry tests use level 1 gear and characters and are excluded from the results.

Times are medians in seconds for seeds 1–5. The boss total is the median of each run's combined
phases. The last column gives the shortest individual boss phase across all five seeds.

| Weapon | Operatives | Opening | Rings | Fold | Boss total | Shortest phase |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Halberd | 33.9 | 42.9 | 77.0 | 83.4 | 201.6 | 35.5 |
| Baton | 47.1 | 44.0 | 209.7 | 102.6 | 353.9 | 41.1 |
| Shotgun | 77.8 | 39.4 | 65.5 | 60.0 | 167.4 | 28.2 |
| Rifle | 48.0 | 60.7 | 108.2 | 114.8 | 299.5 | 44.8 |

Shotgun seed 2 misses the 30-second opening target. The baton spends longer in rings alone than the
180-second target for the entire boss. The shotgun also exceeds the 60-second operative target.
Review movement and attack opportunities during rings with a player before changing health or damage.

## Continuous attack benchmark

The [timing fighter](../../tests/unit/sim/scriptedFighter.ts) attacks continuously with skills and
invulnerability. The existing fixtures use level 29 for the finale and zone-specific gear for each
of the 15 earlier bosses. Both experiments count combat steps at 60 Hz with the
[live phase resolver](../../src/sim/enemies/act5CollapseRoster/bosses.ts). The breach occurs at 75%
health and the fold at 40%. The old 73% dialogue threshold also delayed the measured
start of rings. Dialogue now shares the live attack thresholds.

| Weapon | Sovereign median (s) | Longest earlier median (s) | Earlier zone |
| --- | ---: | ---: | --- |
| Halberd | 170.2 | 84.2 | subdeck_media |
| Baton | 159.4 | 83.0 | sodium_lightbox |
| Shotgun | 132.1 | 64.8 | sodium_lightbox |
| Rifle | 135.2 | 80.9 | subdeck_media |

The Sovereign has the longest median for each weapon across these 320 fights. All weapon medians pass
the [timing assertions](../../tests/unit/sim/finaleLength.test.ts), though shotgun seed 2 takes just
23.7 seconds in the opening. The bots differ in movement, gear and tactics, so the gap between
experiments cannot isolate the effect of invulnerability. Owner playtesting remains open under
`Collex-vofx`. No balance settings changed.
