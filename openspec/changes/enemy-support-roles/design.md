# Design: Enemy support roles

Skills: `game-systems`, `content-standards`, `performance-budgets`.

The roles are intents in the existing tactics layer (`src/sim/ai/sutraRules.ts`, `systems/tactics.ts`), not separate systems, so they share the staggered evaluation. Each reuses a base body and gets one clear shape: plate, antenna, horn, tripod.

The repair rate is low on purpose. An ally of a repairer should live a few seconds longer, not forever.
