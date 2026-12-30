# World effect scores

`render.py` makes four 48 kHz mono Opus takes for each of the 100 standard enemy cues and seven machine cues. The seed depends on the cue key and take number. It also makes four distant-machinery candidates in the review folder. The bank retains each cue's existing generated fallback, positional settings and event limits.

ChucK 1.5.5.7 runs the scores with `--silent`. Sector I uses wet contact noise, damped slabs, short relay bounces and water micro-impulses. Sector II uses low slag and press modes. Sector III uses short, inharmonic glass resonances. Sector IV uses sparse, dry particles with frost and tube modes. Sector V combines moving wire contacts with a damped low body. The enemy kind changes contact, tuning and how the body moves. Wind-up durations in Sectors II–V follow the simulation roster. The warning band rises during the wind-up. The scores use sample-exact envelopes, custom Chugens, modal banks, contact bounce, moving filters, FFT/IFFT cross-synthesis and the STK BlowBotl physical model.

SuperCollider's `Score.recordNRT` runs an original seeded score for six texture candidates. `DynKlank` models drops striking a surface, `Dust2` sets irregular drop times, and a short `CombC` return models the shaft or room. An overlap crossfade wraps the six-second loop. The texture and distant machinery takes are review candidates.

Run from the repository root with ChucK, SuperCollider, FFmpeg (libopus), Python with NumPy, ImageMagick, and the project's Playwright Chromium installed.

```bash
python3 -B assets-src/sounds/world/render.py
python3 -B assets-src/sounds/world/texture.py review/2026-12-30/media-sound-world/textures
world_pcm=$(mktemp -d)
node assets-src/sounds/world/offline-review.mjs "$world_pcm"
python3 -B assets-src/sounds/world/review.py "$world_pcm"
```

The review uses the existing generated dry cues and isolated ambience recipes. Each sector demo plays old, pause, new. The plots use a shared time axis and loudness matching. The crowded fixture triggers three sounds for each of 30 positioned enemies through the browser's real engine graph and uses one representative warning per Sector. It compares with the same fixture with the warning's gain set to zero. That preserves the take and pitch picker sequence. The band measurement uses a third-octave band centered on the composed warning frequency.

Review files are under `review/2026-12-30/media-sound-world/`. Nobody has listened to these recordings in this pass. The owner judges them by ear.
