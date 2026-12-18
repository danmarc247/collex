## 1. Story

- [x] 1.1 Globals: variables, unlock rules, trust and knowledge arithmetic, true order
- [x] 1.2 Acts I to IV: 17 chapters, finale with three refusal endings and the renewal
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

- [x] 5.1 Boot: create the director from `public/story/collex.json`, restore and save it with the game
- [x] 5.2 HUD: show `StoryLine`s as barks and subtitles, title cards, conversations with choices (done: conversation panel), interface decay from `progress()`
- [x] 5.3 Sim glue: build `StoryContext` each frame; call `due` on scene entry and `greet` on station open
- [x] 5.4 Collapse sequence: read `ending()` and call `collapse()` for echo lines

## 6. Finale stage and the Collapse

- [x] 6.1 Scene `hangar` (Hangar-00): hand-built level, registered in sim, boot, audio zone and place names; gate travel
- [x] 6.2 Stage system: cue, the Ensemble, the hold, the quiet window and the `collapse` event; unit tests
- [x] 6.3 Collapse timeline (`src/game/collapse.ts`), camera override hook, `collapse` post step (TSL), wired in `game.ts` on stepped time in test mode; reduced-motion fade
- [x] 6.4 Collapse audio: low-pass to 28 Hz rumble, 180 Hz to 14,200 Hz sine, hard mute on the cut
- [x] 6.5 HUD: blinking `>` cursor, the empty title with `[START NEW TAKE]`, gate button once chapter 15 is told
- [x] 6.6 Tests: timeline and audio units, renderer step order, end-to-end boot within the low budget and the run to the title
- [x] 6.7 Chorus of telemetry (audio layer 2: the player's own sounds pitched and panned into a roar)
- [x] 6.8 The Interlocutor and his lines on stage; paint lifting off the floor in phase 2; richer corridor; the sim side of lying flat (`Corpse.flat`) and the ease (view side: wire `flat` in `view/actors`)
