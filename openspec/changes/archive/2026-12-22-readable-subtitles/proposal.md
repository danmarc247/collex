# Readable subtitles

## Why
At 800 px window width the subtitle box shrinks to 4 px, so each word stands on its own line. Subtitles
also show the story's raw speaker tags, for example SOVEREIGN and STAGE.

## What Changes
- The subtitle stack keeps a readable width in small windows.
- Subtitles show the same speaker names as conversations, and none for stage directions.

## Impact
- Specs: `hud-widgets`
- Code: `src/game/hud/barks.ts`, `src/game/hud/hud.css`
