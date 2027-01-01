# Proposal review

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hues of a picture | `tests/unit/content/generatedMedia.test.ts` (`generated media: Zone palettes`) | Collex-py2s.1 | Passed 2026-12-30: 20 murals and frames of 8 films within the two hues of their Zone |
| Seam of a loop | `tests/unit/content/generatedMedia.test.ts` (`generated media: loops, silence and budgets`) | Collex-py2s.2 | Passed 2026-12-30 |
| Reduced motion | `tests/browser/generatedMedia.browser.test.ts`, `tests/browser/lightWalls.browser.test.ts` | Collex-py2s.2 | Passed 2026-12-30 |
| Seven murals | `tests/unit/level/lightWalls.test.ts`, `tests/unit/content/generatedMedia.test.ts` | Collex-py2s.1 | Passed 2026-12-30 |
| Measured recording | `tests/unit/audio/tripleCheckAudit.test.ts` | Collex-py2s.7 | Passed 2026-12-30: 512 files within the limits |
| Ten hits in a row | `tests/unit/audio/sampleBank.test.ts` | Collex-py2s.4 | Passed 2026-12-30 |
| Missing file | `tests/browser/audioSamples.browser.test.ts`, `tests/unit/audio/sampleBank.test.ts` | Collex-py2s.4 | Passed 2026-12-30: a generated swing sounds when the download does not succeed |
| Size of the recordings | `tests/unit/audio/recordings.test.ts`, `tests/unit/audio/tripleCheckAudit.test.ts` | Collex-py2s.4 | Passed 2026-12-30 |
| Crowded fight | `tests/browser/crowdedWarnings.browser.test.ts`: all 20 recorded warnings, each in its Sector, stand 9.2 to 18.7 dB above 30 enemies in their own band | Collex-ki12 | Passed 2026-12-30 |
| Origin of every file | `tests/unit/content/generatedMedia.test.ts`: every mural, film and pattern has its own entry with its scripts and a licence that leaves the output free | Collex-py2s.1 | Passed 2026-12-30 |

Open:

- No one has listened to the recordings.

## Notes from the tasks

- Origin of every file (task 1.1): `tests/unit/content/generatedMedia.test.ts` (`generated media: known origin`). Pass: all 20 Zone murals (`public/assets/murals/*.webp`) and 8 silent films (`public/assets/transmissions/*.webm`) recorded in `assets-src/SOURCES.md` with tool/model/licence, zero FLUX entries, model-made disclosure in `src/game/hud/menus/credits.ts`.
- Hues of a picture (task 1.1): `tests/unit/content/generatedMedia.test.ts` (`generated media: Zone palettes`). Pass: all 20 Ming murals (97.7–100.0% hue match) and sample frames of all 8 films stay within each Zone's two OKLab hues (`zonePalettes.ts`) and strictly below warning/loot chroma.
- Seam of a loop (task 1.2): `tests/unit/content/generatedMedia.test.ts` (`generated media: loops, silence and budgets`). Pass: all 8 films are 3.00–3.33 s silent VP9 loops (0 audio tracks, provenance metadata intact), seam MAE ≤ middle-frame neighbor diff, total folder 4.1 MB (down from 15.0 MB).
- Reduced motion (task 1.2): `tests/browser/generatedMedia.browser.test.ts` + `tests/browser/lightWalls.browser.test.ts`. Pass in Chromium: with `reducedMotion` or `reduceFlashing` enabled, filmed light walls (`projection_sanctuary`, `corroded_noir`) hold their graded still print and switch back immediately on toggle.
- Measured recording (Collex-py2s.4): `python3 -B scripts/sound/check.py`. 84 combat takes, −18.23 to −17.95 LUFS, highest true peak −2.60 dBTP. See media-sound/measurements.csv.
- Ten hits in a row (Collex-py2s.4): `tests/unit/audio/sampleBank.test.ts`. Seeded sequence, missing takes, no immediate repeats.
- Missing file (Collex-py2s.4): `tests/browser/audioSamples.browser.test.ts`. Offline output contains a generated swing after failed downloads.
- Crowded fight (Collex-py2s.7): `tests/unit/audio/tripleCheckAudit.test.ts` + independent 5-Sector Chromium 30-enemy audit. All 20 active enemy warnings (19 recorded + `telegraph_runner` generated fallback) clear the combined combat+enemy+machine bed by +3.03 to +10.68 dB in their own band after calibrating 6 under-gained Sector 2/4/5 telegraphs; limiter ≤ 0.247 dB (< 3 dB), peak 25/28 voices, 0 steals. See `review/2026-12-30/media-sound-audit/REPORT.md`.
- Size of the recordings (Collex-py2s.4): `tests/unit/audio/recordings.test.ts`. 489,557 combat bytes. Largest combat file 9,352 bytes. No files until unlock.

## Combat comparison · Collex-py2s.5

Debug → REVIEW → sound-comparison plays OLD, NEW 1, OLD, NEW 2 and so on.
The local review directory `review/2026-12-30/media-sound/` holds paired
spectrograms and RMS curves, group WAVs, measurements and the two fights.
No one has listened yet. The owner's listening decision remains open.

The Playwright half-second probe decoded 24,000 frames at 48 kHz with the
first signal at frame 3 for Ogg Opus in Chromium 161, Firefox 162 and
WebKit 27.2. Chromium returned 23,976 frames for WebM Opus and 23,872 for
Ogg Vorbis. WebKit used scratch-local GStreamer libraries.

Csound uses modal filters, a feedback waveguide, granular excitation,
phase distortion, a spectral morph and convolution with a synthesized
panel response. Pure Data uses band-shaped noise and a damped delay
with nonlinear feedback. The first export had residual DC at the tail.
High-pass filtering after saturation and a longer silent tail fixed it.

The generated runner clears the 30-enemy bed by 3.67 dB in its band.
The mix rises by 4.87 dB there. The revised recording was 10.15 dB below
the bed at 958–1,207 Hz, so it remains available only for comparison.
Peak occupancy was 17 of 28 voices and measured compressor reduction
was under 0.002 dB. This checks the combat bank. Independent task 3.4
still covers all recordings.

Across four takes, the 1 kHz share of a light armour hit rose 8.9 dB
relative to the old hit. The shield gained 12.6 dB at 4 kHz and flesh
gained 6.5 dB at 125 Hz. The shotgun gained 9.2 dB at 62.5 Hz and the
rifle gained 2.1 dB at 4 kHz. These compare octave shares of total energy,
so an overall level increase cannot account for the differences.
The 512-file check measured at most 1,034,068 bytes for core plus a Sector.

### World effects (task 3.3)

- Measured recording (task 3.3): `assets-src/sounds/world/review.py` decoded Opus and checked duration, LUFS, true peak, DC and edges. 428 enemy and machine takes passed. `review/2026-12-30/media-sound-world/measurements.csv` includes the old cues and band energy.
- Size of the recordings (task 3.3): `tests/unit/audio/recordings.test.ts` includes core and the loaded Sector. All five fit below 1.5 MB.
- Crowded fight (task 3.3): `assets-src/sounds/world/offline-review.mjs` and `review.py` drove 30 positioned enemies and the recorded combat library through the game audio graph. Five representative cues measured 3.45 to 7.87 dB above the bed in their own bands. The largest limiter reduction was 0.81 dB and peak occupancy was 24 of 28 voices. `review/2026-12-30/media-sound-world/mix.json` records each pass. Independent check remains task 3.4.
- Enemy cue coverage (task 3.3): `tests/unit/audio/worldRecordings.test.ts` checks all five roles and sectors against existing routing and generated fallbacks. Pass. Four takes per cue.
- Weather candidate seams (task 3.3): `assets-src/sounds/world/texture.py` checks each decoded 6 s file against its adjacent-sample steps. Six passed. `review/2026-12-30/media-sound-world/textures/seams.csv` records measurements. Textures and distant machinery await listening.

### Independent third check (task 3.4 · Collex-py2s.7)

- Comparison & review panel (Collex-py2s.7): `tests/browser/audioSamples.browser.test.ts` + `src/game/overlays/soundComparison.ts`. All 128 packaged cues + 6 weather loops + `distant_machinery` grouped and playable OLD vs NEW in `Debug → REVIEW → sound-comparison`. No agent can listen; owner's ear decides.
- Crowded fight (all 5 Sectors, all 20 warnings) (Collex-py2s.7): Independent Chromium `OfflineAudioContext` 30-enemy mix with combat + enemy + machine banks active. Calibrated 6 under-gained Sector 2/4/5 telegraphs in `world.data.ts`; all 20 active warnings clear bed by +3.03 to +10.68 dB (`telegraph_runner` confirmed masked at −9.65 dB recorded and stays `reviewOnly: true` with +8.30 dB generated fallback). Max limiter reduction 0.247 dB, max 25/28 voices, 0 steals. Full table in `review/2026-12-30/media-sound-audit/REPORT.md`.

## 1 January 2027

Checked the thirteen source tiles with `tests/unit/content/patternLibrary.test.ts` and the comparisons under `review/2026-12-30/media-patterns/`. The independent measurement report is `review/2026-12-30/media-sound-audit/REPORT.md`. These checks cover production of the recordings and their measured comparison. The review-only machinery and weather candidates remain outside the game mix. No sound changes.

### Release check on 1 January 2027

`npm run verify` passed on `c0eeef8c1`. There were 9,940 unit, 1,967 Chromium and 110 end-to-end passes, with 13 unit and 103 browser cases skipped. The trace check covered 326 rows with no gaps. The deployed models match the build in the Dreadnought and court stand-in samples.
