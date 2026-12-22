# Design

## Options

| Option | For | Against |
|---|---|---|
| Stream objects into the running level | shortest loading screen | pop-ins must be hidden for each object; largest change |
| Load the next place completely while playing | loading screen only builds | parsing models on the main thread causes stutter; graphics and memory budget for two places |
| **Download only the files of the next place while playing** | no pop-in, no stutter, no graphics memory | parsing and compiling still happen behind the loading screen |

Chosen: the third.

## Parts

- `src/engine/assets/filePrefetch.ts`: queue of file paths. One request at a time with `priority: 'low'`. A new wish replaces what is waiting. It pauses while a place is loading and does nothing when the browser asks to save data.
- `src/game/nextPlaces.ts`: which places come next. Pure function.
- `src/game/view/level/placeFiles.ts`: which files a place needs. It uses the same tables as the level view, and a test compares it with what the views really request.
- `game.ts` only wires them: when the title is up, and after each finished build.

The files come back from the browser cache when the normal loader asks for them. After the cache time of the host the browser only asks whether the file changed.

## Title first

`createGame` skips the first build when the game opens on the title screen. The frame loop starts the normal transition as soon as the flow leaves the title and no level is built. This is one place for all ways to start: button, debug menu, autoplay.

Direct starts (test mode, reload into a chosen character, collapse preview) build at once, as before.

## Next place

| Now | Next |
|---|---|
| Title, character without progress | Corroded Noir (look of the tutorial), then the hub |
| Title, character with progress | the hub or Zone the save opens in |
| Outpost | first Zone of the Sector that is not cleared; all cleared: the next outpost |
| Zone | outpost of its Sector |
