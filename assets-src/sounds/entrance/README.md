# Entrance sounds

One sound per boss, 2 to 3 seconds, stereo, played once while the game halts.
The hit of the sound falls on the moment the pose lands.

- `sector1.py` to `sector5.py`: the bosses of each Sector, one function per boss.
- `shell.py`: rooms, gates, saturation and loudness, on top of `../signal/kit.py`.
- `render.py [name ...]`: writes the chosen versions to `public/assets/sounds/entrance/`.
  `render.py --all DIR` writes every version for comparison.
- `mix.mjs`: plays the versions in the game's mixer over the lowered room sound.
- `compare.py`: levels, share of sub-bass, tail and width of each version.

Run with `python3 -B` from the repository root, then `python3 scripts/sound/check.py`.

## What each boss is known by

| Boss | Course | Tools and effects |
|---|---|---|
| Auditor | plates grind and lock, a counter runs down | Csound, ChucK, Pure Data; tape, granular smear |
| Arbiter | a press fills, then knocks three times, slowly | Csound, ChucK, Pure Data; phaser, valve hiss |
| Regulator | lamps charge, strike, and buzz downwards | Csound, ChucK, SuperCollider; phaser sweep, short echo |
| Coral | fibres tear, a wet weight, cracks that close in, dead stop | Csound, ChucK, SuperCollider, Pure Data; phaser, cut tail |
| Weaver | wires wind up, four snap, echoes jump from side to side | all four; long ping-pong delay, detuned tape |
| Pale Sovereign | a drawn blade, one cold note, a hall that holds it | all four; frozen spectrum, sub drop, long tail |

Three versions of each were compared in the mixer of the game. The chosen ones are in `render.py`.
