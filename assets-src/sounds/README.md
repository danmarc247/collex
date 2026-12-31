# Recorded effects

Keep original scores and renderers under combat/, world/, signal/ or entrance/. Use an existing SOUNDS key
or supply its generated fallback first. Add one entry in
src/engine/audio/samples/{combat,world}.data.ts, for example
`hit: {group: 'hit', scope: 'core', variants: 4, gain: 0.8}`.
Gain multiplies the old voice gain. Default pitch spread is ±3%.
Use core for common cues, sector-1 through sector-5 for local cues.
Loading prepares the bank before play. The first gesture unlocks playback.
Sector changes release decoded local cues.

Production builds combine the original Ogg bytes in manifest order into one
hashed file for core and one per sector. The build skips review-only effects.
Keep the individual files for development, review and recovery if a pack
is missing or malformed. No manual packaging step is needed.

Write public/assets/sounds/<group>/<key>_1.ogg through _4.ogg (at least four
for repeated effects). Use mono 48 kHz Ogg Opus. Only sounds at the ears of
the player may have two channels, marked `stereo: true` in the table. Their
loudness is that of both sides together. Entrances have one take, up to 3 s. Combat folders are swing,
shot, hit, guard, blast and warning. World folders are enemy, machine,
weather and room. After decoding aim for −18 LUFS integrated (±1 LU,
pad short cues to 400 ms for metering), true peak ≤ −1.5 dBTP,
absolute DC ≤ 0.001 and first/last sample ≤ 0.002. Fade both edges.
Length 0.04–2 s for combat, up to 6 s for world cues. Limit 60,000 bytes
per file and 1,500,000 for core plus any one Sector. Nothing before title.
Record provenance in assets-src/SOURCES.md. Run python3 scripts/sound/check.py
from the repository root and compare in Debug → REVIEW → sound-comparison.

## Signal bank

`python3 -B assets-src/sounds/signal/render.py [cue ...]` makes the cues of critical
hits (`breaks.py`), of steam, sparks and short circuits (`faults.py`) and new versions
of ten weak one-shots (`bank.py`). Stems come from Csound, SuperCollider, ChucK and
Pure Data, `kit.py` mixes them. `python3 -B scripts/sound/rank.py` lists the bank from
the weakest cue to the best, with the nearest neighbour of each.

## Reproduction and review

From the repository root, run `python3 -B assets-src/sounds/combat/render.py`.
Optional cue names restrict the render. It uses Csound, vanilla Pure Data,
NumPy and FFmpeg with libopus. The score columns set resonance, pressure
drop, rise, air and the balance of four independently rendered stems.
The renderer fills the Pd patch parameters in a temporary directory.
The three Csound output channels are contact, body and ringing steel.
The Pd feedback spring supplies the fourth stem.

Run `python3 -B scripts/sound/check.py` with ImageMagick, DejaVu Sans Mono,
Node and Playwright Chromium installed. Use `--combat` to check just this
bank while other files are being made. The checker writes measurements,
matched-level comparisons and WAVs under `review/2026-12-30/media-sound/`.
Each demo plays the old cue, a short pause, then take one, in manifest order.
The sheets pair each take with the original on the same time and level scales.
Octave columns are the share of total power in dB. The checker gates
400 ms K-weighted blocks at −70 LUFS and 10 LU below the preliminary mean.
Peak interpolation is fourfold. A short effect is zero-padded only for metering.

In the 30-enemy test each attacker produces a cue and a contact 60 ms
after the previous attacker. The runner warns at 900 ms. The same seeded
fight plays again with only the warning muted. Compare the difference
signal with the bed over 1.75–2.25 kHz for the generated runner and
a third of an octave around the strongest partial for the recorded one. Chromium's compressor meter settles
during three seconds of silence before the first event.

Physical contacts use the shield when it absorbed damage, otherwise
armour when the target has armour, otherwise flesh. A critical hit takes
precedence over the heavy threshold of 25 damage. Stagger takes precedence
over these physical contacts. Elemental hits keep their own routing.
The two prop tools share the baton's shock hit. A review-only cue loads
when selected in the comparison and never replaces its generated fallback.
