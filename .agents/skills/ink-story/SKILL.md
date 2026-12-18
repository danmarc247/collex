---
name: ink-story
description: Use when writing or wiring story, dialogue, branching conversations or quests with ink (inkjs), or when GAME.md enables story.
---

# Story and dialogue with ink

Package: `inkjs@2.4.0`. Source files in `story/*.ink`, compiled JSON in `public/story/`.

## Compile at build time

```bash
npx inkjs-compiler story/intro.ink -o public/story/intro.json
```

Tested. The compiler has no `--help`; arguments are the input file and `-o <output>`. In code the compiler is `import { Compiler } from 'inkjs/full'` (`new Compiler(src).Compile().ToJson()`), for tests only: the game ships the runtime, not the compiler.

## Runtime

```ts
import { Story } from 'inkjs';
const story = new Story(json);
while (story.canContinue) {
  const text = story.Continue();               // one line
  const tags = story.currentTags;              // e.g. ['line:intro_1']
}
story.currentChoices.forEach((c, i) => { /* c.text */ });
story.ChooseChoiceIndex(0);
story.variablesState['gold'];                  // read or write ink variables
const saved = story.state.ToJson();            // save
story.state.LoadJson(saved);                   // restore
```

Tested: continue, tags, choices, variables, save and restore.

## Conventions

- Every line and choice carries a stable id tag:

```ink
VAR gold = 3
Hello. #line:intro_1
* [Take it] You take it. #line:intro_2
  ~ gold = gold + 1
  -> END
```

- With one language, show the ink text directly. With several (see `GAME.md`), look the text up by id: `i18next.t('intro_1')`, falling back to the ink text.
- Ink calls the game only through bound functions: `story.BindExternalFunction('giveItem', (id) => bus.emit('give', id))`. Read the inkjs types for the exact signature before use.
- The game reads story state through `variablesState`; it does not parse line text for meaning.
- Speaker, emotion, camera cue and sound cue are tags too (`#speaker:mara`, `#sfx:door`). One dialogue system turns tags into events on the bus.
- Dialogue UI is HTML over the canvas: text, choices as real buttons, keyboard and gamepad focus, a subtitle setting.
- The story state string goes into the save object next to ECS data and flow state.

## Tests

For each `.ink` file, a unit test compiles it and walks every choice path to an end, failing on compile errors, missing `#line:` tags and dead ends.
