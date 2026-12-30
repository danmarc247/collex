# Proposal review

Replace each planning check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Origin of every file | `tests/unit/content/generatedMedia.test.ts` (`generated media: known origin`) | task 1.1 | Pass: all 20 Zone murals (`public/assets/murals/*.webp`) and 8 silent films (`public/assets/transmissions/*.webm`) recorded in `assets-src/SOURCES.md` with tool/model/licence, zero FLUX entries, model-made disclosure in `src/game/hud/menus/credits.ts`. |
| Hues of a picture | `tests/unit/content/generatedMedia.test.ts` (`generated media: Zone palettes`) | task 1.1 | Pass: all 20 Ming murals (97.7–100.0% hue match) and sample frames of all 8 films stay within each Zone's two OKLab hues (`zonePalettes.ts`) and strictly below warning/loot chroma. |
| Seam of a loop | `tests/unit/content/generatedMedia.test.ts` (`generated media: loops, silence and budgets`) | task 1.2 | Pass: all 8 films are 3.00–3.33 s silent VP9 loops (0 audio tracks, provenance metadata intact), seam MAE ≤ middle-frame neighbor diff, total folder 4.1 MB (down from 15.0 MB). |
| Reduced motion | `tests/browser/generatedMedia.browser.test.ts` + `tests/browser/lightWalls.browser.test.ts` | task 1.2 | Pass in Chromium: with `reducedMotion` or `reduceFlashing` enabled, filmed light walls (`projection_sanctuary`, `corroded_noir`) hold their graded still print and switch back immediately on toggle. |
| Measured recording | `python3 -B scripts/sound/check.py` | Collex-py2s.4 | 84 combat takes, −18.23 to −17.95 LUFS, highest true peak −2.60 dBTP. See media-sound/measurements.csv. |
| Ten hits in a row | `tests/unit/audio/sampleBank.test.ts` | Collex-py2s.4 | Seeded sequence, missing takes, no immediate repeats. |
| Missing file | `tests/browser/audioSamples.browser.test.ts` | Collex-py2s.4 | Offline output contains a generated swing after failed downloads. |
| Crowded fight | `tests/unit/audio/tripleCheckAudit.test.ts` + independent 5-Sector Chromium 30-enemy audit | Collex-py2s.7 | All 20 active enemy warnings (19 recorded + `telegraph_runner` generated fallback) clear the combined combat+enemy+machine bed by +3.03 to +10.68 dB in their own band after calibrating 6 under-gained Sector 2/4/5 telegraphs; limiter ≤ 0.247 dB (< 3 dB), peak 25/28 voices, 0 steals. See `review/2026-12-30/media-sound-audit/REPORT.md`. |
| Size of the recordings | `tests/unit/audio/recordings.test.ts` | Collex-py2s.4 | 489,557 combat bytes. Largest combat file 9,352 bytes. No files until unlock. |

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

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Measured recording | `assets-src/sounds/world/review.py` decoded Opus and checked duration, LUFS, true peak, DC and edges | task 3.3 | 428 enemy and machine takes passed. `review/2026-12-30/media-sound-world/measurements.csv` includes the old cues and band energy. |
| Size of the recordings | `tests/unit/audio/recordings.test.ts` includes core and the loaded Sector | task 3.3 | All five fit below 1.5 MB. |
| Crowded fight | `assets-src/sounds/world/offline-review.mjs` and `review.py` drove 30 positioned enemies and the recorded combat library through the game audio graph | task 3.3 | Five representative cues measured 3.45 to 7.87 dB above the bed in their own bands. The largest limiter reduction was 0.81 dB and peak occupancy was 24 of 28 voices. `review/2026-12-30/media-sound-world/mix.json` records each pass. Independent check remains task 3.4. |
| Enemy cue coverage | `tests/unit/audio/worldRecordings.test.ts` checks all five roles and sectors against existing routing and generated fallbacks | task 3.3 | Pass. Four takes per cue. |
| Weather candidate seams | `assets-src/sounds/world/texture.py` checks each decoded 6 s file against its adjacent-sample steps | task 3.3 | Six passed. `review/2026-12-30/media-sound-world/textures/seams.csv` records measurements. Textures and distant machinery await listening. |

### Independent third check (task 3.4 · Collex-py2s.7)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Measured recording (all 512 + 10 candidates) | `tests/unit/audio/tripleCheckAudit.test.ts` (independent ITU-R BS.1770-4 + 4× true peak + `OpusHead` check) + `ffmpeg ebur128` cross-check | Collex-py2s.7 | All 512 packaged mono 48 kHz Ogg Opus files pass (−18.90 to −17.72 LUFS, ≤ −1.501 dBTP, \|DC\| ≤ 0.00099, \|edge\| ≤ 0.00139, ≤ 10,965 B; 0 B pre-title; core + Sector ≤ 1,019,102 B active). All 6 review-only weather loops pass seam ≤ p99 but measure −33.74 to −20.33 LUFS and stay review-only. |
| Comparison & review panel | `tests/browser/audioSamples.browser.test.ts` + `src/game/overlays/soundComparison.ts` | Collex-py2s.7 | All 128 packaged cues + 6 weather loops + `distant_machinery` grouped and playable OLD vs NEW in `Debug → REVIEW → sound-comparison`. No agent can listen; owner's ear decides. |
| Crowded fight (all 5 Sectors, all 20 warnings) | Independent Chromium `OfflineAudioContext` 30-enemy mix with combat + enemy + machine banks active | Collex-py2s.7 | Calibrated 6 under-gained Sector 2/4/5 telegraphs in `world.data.ts`; all 20 active warnings clear bed by +3.03 to +10.68 dB (`telegraph_runner` confirmed masked at −9.65 dB recorded and stays `reviewOnly: true` with +8.30 dB generated fallback). Max limiter reduction 0.247 dB, max 25/28 voices, 0 steals. Full table in `review/2026-12-30/media-sound-audit/REPORT.md`. |
