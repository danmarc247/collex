## Why

Owner, 30 December 2026: reverb, delay, phasing and filtering can be used dynamically. Until now every place had one fixed reverb and delay, and nothing in the sound told how the player or the Zone is doing.

## What Changes

- Reverb follows the place: short in a passage, long in a hall, almost dry in white Zones, wide in the finale. It blends while the player walks, and distant sounds are wetter than near ones.
- A short, broken delay repeats critical hits, discharges and the sounds of Zones with a failing signal.
- A slow phaser grows on the ambience with Friction. A quick sweep marks a broken picture, and the arrival and fall of a boss.
- A low-pass filter closes with low health and opens with healing and with the last blow on a boss. Walls darken what is behind them, menus and halts muffle the world.
- Steam, sparks and short circuits are heard at their place, in step with the picture.

## Impact

- Affected specs: new `dynamic-sound-effects`.
- Affected code: the existing audio graph and engine, the mix values of the game, the air of the Zones.
- No change to simulation, replays or music.
