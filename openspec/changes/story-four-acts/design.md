## Context

The simulation (`src/sim`) emits `SimEvent`s and keeps Compliance, Friction, deaths, kills, sectors cleared and the deepest Stacks floor. The HUD already shows barks (`Bark { speaker, line }`) and station panels. The story must react to those numbers without the simulation ever knowing about it (`src/sim` does not import the story), and it must be deterministic per seed and savable.

## Decisions

### Ink holds the rules; TypeScript holds the plumbing

Unlock rules, trust arithmetic, knowledge, act detection and the true story order are ink functions in `story/globals.ink` (`chapter_ready`, `bump`, `learn`, `know`, `act`, `story_index`, `story_progress`). The director calls them with `EvaluateFunction`. Reason: a writer can change a threshold without touching code, and the numbers in the spec are read from one place. `src/game/story/table.ts` holds only what ink cannot know: chapter kind, venue station, bark priorities and rate limits.

### One table, many knots

The director never hard-codes text. Each bark trigger maps to a knot name in `table.ts` (`bark_wake`, `bark_streak`, `greet_<station>`, `chapter_NN`, ...). The ink variables written before a visit are the "mirrors": `scene`, `station`, `depth`, `best_depth`, `sectors`, `deaths`, `kills`, `compliance`, `friction`, `tick`, plus per-bark inputs `pick`, `tier`, `streak`, `still_secs`. Everything else in ink is story state: `knowledge`, five trust values, trade counters, choice flags, `seen` (a LIST of told chapters) and `ending`.

### Lines carry ids and tags, assigned by tool

Every line and choice has `#line:<knot>_<nnn>`; speaker, card, sfx and mood are tags. `scripts/story-build.mjs` lints (untagged lines, unescaped `//`, duplicate ids), compiles with `Compiler` from `inkjs/full` and an in-memory `JsonFileHandler` for INCLUDEs, and with `--assign` gives new lines their ids. Ids never change after the first assignment, so saves, translations and sound cues can refer to them.

### Determinism and save

The director derives one `Rng` per roll from `deriveSeed(seed, "story.roll.<n>")`; the whole random state is the counter `n`. The ink story's own random seed (used by `{shuffle}` and `{stopping}` blocks) is set from the same seed; it is part of the ink state JSON. `save()` returns a JSON string: ink state (variables, visit counts, pending choices), the roll counter, rate-limit clocks, tiers seen, recent kills, the take queue and an open conversation. `load()` restores all of it exactly.

### Delivery kinds

Chapters are `take`, `broadcast`, `scene`, `talk`, `finale` or `epilogue`. Takes are K-03's recordings: the card and the first line now, the rest one line per bark window while the player is in a sector. Talks are conversations at stations: `greet(station)` starts the chapter if `chapter_ready` holds there. The finale starts from `due()`. The epilogue is reached only from the finale.

### Rate limit and priority

At most one bark per 360 steps, unless the winning candidate has priority 90 or more. Candidates compete by priority; ties are broken by the seeded Rng. A bark that loses or is dropped is not remembered (except that first-pickup tier lines are only marked as heard when they actually play).

## Integration points (for other modules)

1. At boot: `createStoryDirector(await fetch('/story/collex.json').then(r => r.text()), seed)`; restore with `load()` from the save.
2. Every frame (or step batch): `director.onEvents(events, ctx)`; push each returned `StoryLine` to the bark/subtitle system. Build `ctx` from the world: scene, depth, tick, compliance, friction, deaths, sectors cleared, deepest depth, kills.
3. On scene entry: `director.due(ctx)`; render lines with `card` as title cards.
4. When a station panel opens: `director.greet(station, ctx)`; if `director.conversation()` is non-null, show lines and choices and call `choose(index)`; close with one last `choose(0)` when `choices` is empty.
5. Every frame: `director.progress()` drives interface decay; `director.ending()` tells the Collapse which colour to take; call `director.collapse()` once per beat for echo lines.
6. Include `director.save()` in the save object.
7. HUD (done): cards go to the card part (`src/game/hud/card.ts`), interface decay steps are in `src/game/hud/decay.ts`, and the Collapse echo is read by `game.ts` on the beats of `echoBeat()` (`story/table.ts`).

## Risks and trade-offs

- Conversation menus loop with once-only choices, so the number of paths grows quickly; menus have at most four topics plus an exit.
- A chapter conversation cannot be left half-way without choosing; the UI should offer the exit choice that every menu has.
- Unlock rules read `know()`, which includes a passive part computed from deaths, friction and depth. A player who does nothing but fight can unlock Act II lines without reading anything; that is intended (the world teaches by itself).
