# Verification: remove-endless-stacks

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Recap visible | `tests/unit/game/deathRecap.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Single source | `tests/unit/game/deathRecap.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Hints are true | `tests/unit/game/deathHint.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Way on in a small window | `tests/browser/deathRecap.browser.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Best depth | `tests/unit/sim/stacksRemoved.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Die and redeploy | `tests/e2e/death-recap.spec.ts` | Collex-64a1 | Playwright passed 2026-12-24 at a1b53d19 |
| Command list | `tests/unit/sim/debugCommands.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Swarm | `tests/unit/sim/debugSandbox.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Item tier | `tests/unit/sim/debugSandbox.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Meters clamp | `tests/unit/sim/debugSandbox.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Grant multiple levels | `tests/unit/sim/debugSandbox.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Deploy from the title | `tests/unit/game/debugIntent.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Scaling | `tests/unit/sim/rulebook-combat-enemies.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Scenes without a Zone | `tests/unit/sim/rulebook-combat-enemies.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Stacks target | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Counts inside the curve | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Every campaign zone stays in range | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Packs keep their size | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Route stays guarded | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Endless play is separate | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Safe radius | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Out of view | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Pack sizes stay readable near the surface | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Runners never alone | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Swarm size by step | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Escorts around the elite | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Elite share | `tests/unit/level/placement.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Same seed, same tactics | `tests/unit/sim/tactics.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Step budget with a full sector awake | `tests/bench/cappedSector.bench.ts` | Collex-ezb5 | Vitest bench passed 2026-12-24 (working tree on 66ae50d5) — 600 awake, seed 7, 900 steps after 300 warm-up steps, bundled code: mean 2.84 ms, median 2.38 ms, p99 10.82 ms at load 30 to 40; limit 4 ms |
| No finale elsewhere | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Other streams unchanged | `tests/unit/level/labyrinth.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Round trip | `tests/unit/sim/saveRecovery.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Duplicate item ids | `tests/unit/sim/saveRecovery.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Level and XP survive | `tests/unit/sim/saveRecovery.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Invalid level or XP | `tests/unit/sim/saveRecovery.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Save with a best depth | `tests/unit/sim/stacksRemoved.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| First sector is the smallest | `tests/unit/level/growingSectors.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Foundry is larger | `tests/unit/level/growingSectors.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| The Stacks have one size | `tests/unit/level/growingSectors.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Three zones in order | `tests/unit/level/growingSectors.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Never more than the cap | `tests/unit/level/growingSectors.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Unlock table | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Sector entry unlocks chapter 1 | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Chapter 2 needs a cleared sector or a death | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Chapter 3 follows the Foundry or forty kills | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Chapter 5 needs Sector III and knowledge twenty | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Chapter 7 needs deaths or friction at the Gaffer | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Chapter 10 needs compliance 55 and 150 kills | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Talk chapters wait for their station | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Chapter gap and once only | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| A full run unlocks every chapter once | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Finale needs chapter 15 and knowledge ninety | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| The finale is told whatever happened on the way in | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Nothing else is told in the final map | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| No finale outside the final map | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| The campaign tells every chapter | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| The station panel starts a talk chapter | `tests/unit/story/storyIntegration.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| What counts as a trade | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Mirrors follow the context | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Passive knowledge is capped | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Knowledge is clamped | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Commerce raises trust slowly | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Trust stays inside 0 to 10 | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Priorities | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Triggers | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Wake gives a telescreen line | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Rate limit and death bypass | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Priority picks the rarer line | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Kill streak | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Standing still | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| First pickup of each tier | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Vending results | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Entering each scene | `tests/unit/story/director.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| K-04's own lines are rare | `tests/unit/story/spec.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Drop level | `tests/unit/sim/rulebook-economy-progression.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Restock level | `tests/unit/sim/rulebook-economy-progression.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Level range | `tests/unit/sim/rulebook-combat-enemies.test.ts` | Collex-64a1 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
