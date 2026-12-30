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
| Deck-05 Sovereign | a hatch rolls shut, a printer writes three lines and tears them off | Csound, ChucK; pan with the print head, short room |
| Prussian Architect | three strokes of a pencil, three beams that fall into place | Csound; short echo, phased grain ghost |
| Arbiter | a press fills, then knocks three times, slowly | Csound, ChucK, Pure Data; phaser, valve hiss |
| Copper-Oxide Prime | a dry hinge opens all the way, rust comes down like hail | Csound, ChucK, SuperCollider; phaser on the shriek |
| Amber Manifold | gulps that get slower and lower, then one clear crack | Csound, ChucK, SuperCollider; phaser, long sub fall |
| Cobalt Leviathan | a foundry horn, answered from the far end of the hall | Csound, ChucK, Pure Data; dark room, tape |
| Regulator | lamps charge, strike, and buzz downwards | Csound, ChucK, SuperCollider; phaser sweep, short echo |
| Three-Panel Warden | shutter left, shutter right, slam; a beam goes from pane to pane | Csound, ChucK; gated room, phaser |
| Ruby Chevron Prime | an edge runs up the glass, the pane goes in one piece | Csound, ChucK, SuperCollider; two phaser dives, grain smear |
| Coral | fibres tear, a wet weight, cracks that close in, dead stop | Csound, ChucK, SuperCollider, Pure Data; phaser, cut tail |
| Compass Vector | a point is set down and turns, faster, until it stops at you | Csound, ChucK; the rounds pan and dim |
| Gold-Veined Monolith | lake ice sings, breaks twice, a soft vein rings | Csound, ChucK, SuperCollider, Pure Data; long plate, tape |
| Weaver | wires wind up, four snap, echoes jump from side to side | all four; long ping-pong delay, detuned tape |
| Celestial Parallax | it passes left, right, left, and lands behind you | Csound, ChucK; Doppler, one side upside down, reversed room |
| Cortex Node Zero | cells fire at random, become one pulse, the pulse speaks | Csound, ChucK, SuperCollider; moving formants, dead stop |
| Pale Sovereign | a drawn blade, one cold note, a hall that holds it | all four; frozen spectrum, sub drop, long tail |

Three versions of each were compared with each other and with the chosen ones of the other bosses (`compare.py`);
the chosen ones were then played in the mixer of the game. The chosen ones are in `render.py`.
