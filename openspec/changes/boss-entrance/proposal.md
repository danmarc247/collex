## Why

Owner, 30 December 2026, as a general commandment: when the player reaches a boss, the game halts briefly, hides the interface and zooms in on the boss, who plays a sound made only for this moment and gets a large overlay with the name. Then the camera goes back out and play resumes. Today a boss only gets a health bar.

## What Changes

- Every boss has an entrance of about four seconds: halt, zoom, pose, own sound, large name, back to play.
- The player can skip it. It costs no health and no time in the fight.
- A boss without an entrance fails a test, so the rule also holds for new bosses.

## Impact

- Affected specs: new `boss-entrance`.
- Affected code: main loop halt, camera override, interface visibility, boss poses, one sound per boss, one overlay.
- No change to simulation, balance or replays.
