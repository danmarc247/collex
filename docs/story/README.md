# Collex story bible

This folder is the readable form of the story that lives in `story/*.ink`. The ink files are the text of the game; these pages explain them. When the two disagree, the ink and `openspec/changes/archive/2026-12-19-story-four-acts/` win, and these pages get fixed.

| Page | What it holds |
|---|---|
| [synopsis.md](synopsis.md) | The whole story in true chronological order, including what the player is never told outright |
| [chapters.md](chapters.md) | The 17 chapters: told order against story order, kind, venue and the exact unlock rules |
| [characters.md](characters.md) | Character sheets: every actor's role within the role, private want and tell; the three departments; the previous unit |
| [motifs.md](motifs.md) | Recurring objects, places and numbers, and how each changes meaning |
| [style.md](style.md) | The voice of the writing, the tagging conventions, how to add a line or a chapter |
| [barks.md](barks.md) | Every reactive knot: trigger, priority, rate limit, who speaks |

Build the story with `npm run story:build`. It lints every line, compiles `story/collex.ink` with all its INCLUDEs through inkjs and writes `public/story/collex.json`. Add `-- --assign` to give any new line or choice its stable `#line:` id.

## File map

| File | Contents |
|---|---|
| `story/collex.ink` | Root: only INCLUDEs |
| `story/globals.ink` | Variables, helper functions, unlock rules, the true order, trust and knowledge arithmetic. Prints nothing |
| `story/act1.ink` to `act4.ink` | Chapters 1 to 4, 5 to 8, 9 to 14, 15 to 17 (the four story phases), including the three endings |
| `story/vendors.ink` | Station greetings, shifting with trust and knowledge |
| `story/telescreens.ink` | Reactive barks: telescreen chyrons, intercom, K-04's own lines |
| `story/takes.ink` | K-03's found takes (chapters 1, 4, 9) and his ambient scraps |
| `src/game/story/index.ts` | The story director (the only code that talks to ink) |
| `src/game/story/table.ts` | The one table of chapter kinds, venues, bark priorities and rate limits |
