## 1. Story

- [x] 1.1 Globals: variables, unlock rules, trust and knowledge arithmetic, true order
- [x] 1.2 Sectors I to IV: 17 chapters, finale with three refusal endings and the renewal
- [x] 1.3 Vendors: greetings by trust and knowledge, the merchant slip
- [x] 1.4 Telescreens: barks for every trigger, K-04's one-liners, Collapse echo lines
- [x] 1.5 Found takes: K-03's recordings and ambient scraps

## 2. Tooling and code

- [x] 2.1 `scripts/story-build.mjs`: lint, assign ids, compile, write `public/story/collex.json`; `story:build` script
- [x] 2.2 Story director in `src/game/story` (index, table)

## 3. Tests

- [x] 3.1 Compile, lint, permutation, walks over all choice paths
- [x] 3.2 Director: barks, rate limit, unlock examples, trust, determinism, save and load, endings
- [x] 3.3 One test per scenario of `specs/story/spec.md`

## 4. Docs

- [x] 4.1 `docs/story/`: synopsis, chapter table, characters, motifs, style, barks

## 5. Integration (other modules)

- [x] 5.1 Boot: create the director from `public/story/collex.json`, restore and save it with the game (built, no test: src/game/boot.ts, src/game/registry.ts, src/game/game.ts)
- [x] 5.2 HUD: show `StoryLine`s as barks and subtitles, title cards, conversations with choices, interface decay from `progress()` (built, no test: src/game/hud/conversation.ts, src/game/hudSync.ts)
- [x] 5.3 Sim glue: build `StoryContext` each frame; call `due` on scene entry and `greet` on station open (built, no test: src/game/story/narrator.ts, src/game/game.ts)
- [x] 5.4 Collapse sequence: read `ending()` and call `collapse()` for echo lines (built, no test: src/game/story/narrator.ts, src/game/collapse.ts)
