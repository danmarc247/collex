# Entrance sounds

One sound per boss, 2 to 3 seconds, stereo, played once while the game halts.
The hit of the sound falls on the moment the pose lands.

- `sector1.py`: the bosses of Sector 1, one function per boss.
- `shell.py`: rooms, gates, saturation and loudness, on top of `../signal/kit.py`.
- `render.py [name ...]`: writes the chosen versions to `public/assets/sounds/entrance/`.
  `render.py --all DIR` writes every version for comparison.
- `mix.mjs`: plays the versions in the game's mixer over the lowered room sound.
- `compare.py`: levels, share of sub-bass, tail and width of each version.

Run with `python3 -B` from the repository root, then `python3 scripts/sound/check.py`.
