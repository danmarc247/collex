"""Render six seamless texture candidates for the owner comparison."""
import csv
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np

from render import SOURCE, decode, encode, loud, peak

NAMES = ('rain_metal', 'rain_concrete', 'rain_glass', 'drips', 'shaft_wind', 'thunder')


def render(output):
    output.mkdir(parents=True, exist_ok=True)
    rows = [('cue', 'seconds', 'LUFS', 'dBTP', 'seam step', 'p99 adjacent step')]
    with tempfile.TemporaryDirectory(prefix='collex-weather-') as tmp:
        path = Path(tmp) / 'texture.wav'
        for kind, name in enumerate(NAMES):
            process = subprocess.run(
                ['sclang', '-D', str(SOURCE / 'weather.scd')], check=True, timeout=30,
                env={**os.environ, 'WORLD_TEXTURE': str(kind), 'WORLD_WAV': str(path),
                     'QT_QPA_PLATFORM': 'offscreen', 'QTWEBENGINE_DISABLE_SANDBOX': '1'},
                capture_output=True, text=True,
            )
            if not path.exists():
                raise RuntimeError(process.stdout + process.stderr)
            # Fold the extra tail into the start. The wrap is now a contiguous piece of input.
            offset = 4800
            length = 288000
            overlap = 14400
            samples = decode(path)[offset:offset + length + overlap]
            path.unlink()
            phase = np.linspace(0, np.pi / 2, overlap)
            samples[:overlap] = samples[:overlap] * np.sin(phase) + samples[length:] * np.cos(phase)
            samples = samples[:length]
            samples -= samples.mean()
            samples *= min(10 ** ((-18 - loud(samples)) / 20), 0.73 / max(abs(samples)))
            # Encode three repeats. This gives the codec continuous context around the middle cut.
            encoded = Path(tmp) / 'continuous.ogg'
            encode(encoded, np.tile(samples, 3), '40k')
            candidate = Path(tmp) / f'{name}.ogg'
            encode(candidate, decode(encoded)[length:2 * length], '42k')
            x = decode(candidate)
            seam = abs(x[-1] - x[0])
            p99 = np.quantile(abs(np.diff(x)), .99)
            rows.append((name, len(x) / 48000, loud(x), peak(x), seam, p99))
            if not np.isfinite(x).all() or len(x) != 288000 or seam > p99 or candidate.stat().st_size > 60000:
                raise ValueError(f'{name}: texture exceeded a seam, size, duration or sample limit')
            with tempfile.NamedTemporaryFile(dir=output, delete=False) as pending:
                pending.write(candidate.read_bytes())
            Path(pending.name).replace(output / candidate.name)
            print(f'{name:16} {len(x)/48000:.3f}s {loud(x):6.2f} LUFS {peak(x):6.2f} dBTP '
                  f'seam {seam:.5f} (p99 step {p99:.5f})')

    with (output / 'seams.csv').open('w', newline='') as stream:
        csv.writer(stream).writerows(rows)


if __name__ == '__main__':
    render(Path(sys.argv[1]).resolve())
