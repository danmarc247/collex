## Why

The owner asked on 22 Dec 2026 for a loop of its own when the player refuses the final fight. Until now a refusal was silent.

## What Changes

- Slot 42, `refused.mp3`: it plays under the last words of a refusal and again at `[START NEW TAKE]` after the Collapse.
- `CUSTOM_MUSIC.md` in the repository root lists all file names (owner request). `public/music/` is empty and holds only the owner's files; its README and manifest are gone.
- The Collapse and its blackout keep their own sound. At the prompt the game's audio context wakes with effects and ambience at zero.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `music-player`: 42 slots, the refused slot.
- `audio-ducking`: the context sleeps until the prompt, not after it.
- `collapse-ending`: game audio returns at the prompt, music only.

## Impact

`src/game/musicSlots.ts`, `src/game/game/{ownerMusic,collapseSound,audioMix,pageEvents}.ts`, `src/game/collapse.ts`, music documents. No package, no audio file.
