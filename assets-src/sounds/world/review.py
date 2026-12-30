"""Measure decoded world files and create paired audio and spectrograms."""
import csv
from html import escape
import json
from pathlib import Path
import subprocess
import sys
import wave

import numpy as np

from render import ROOT, cues, snake
from meter import BANDS, bands, db, decode, loud, peak
from texture import NAMES

RATE = 48000
ASSETS = ROOT / 'public/assets/sounds'
OUT = ROOT / 'review/2026-12-30/media-sound-world'
WINDOW = np.hanning(2048)


def wav(path, samples):
    with wave.open(str(OUT / path), 'wb') as stream:
        stream.setparams((1, 2, RATE, 0, 'NONE', 'NONE'))
        stream.writeframes(np.rint(samples * 32767).astype('<i2').tobytes())


def paired(old, new):
    # One common gain after loudness matching keeps either file from clipping in the demo.
    old = old * 10 ** ((loud(new) - loud(old)) / 20)
    gain = min(1., .87 / max(np.max(abs(old)), np.max(abs(new))))
    return old * gain, new * gain


def plot(x, length):
    offsets = np.linspace(0, length, 360, dtype=int)
    padded = np.pad(x, (1024, length - len(x) + 1024))
    frames = np.lib.stride_tricks.sliding_window_view(padded, 2048)[offsets]
    spec = db(abs(np.fft.rfft(frames * WINDOW, axis=1) / 512) ** 2)
    u = np.clip((spec[:, np.geomspace(682, 2, 88).astype(int)].T + 78) / 72, 0, 1)
    rgb = np.stack([12 + 235 * u ** 2, 19 + 205 * u, 33 + 155 * np.sqrt(u)], axis=2)
    level = np.zeros((28, 360, 3)) + [17, 25, 39]
    y = np.clip(-db((frames ** 2).mean(axis=1)) * 27 / 70, 0, 27).astype(int)
    level[y, np.arange(360)] = [255, 183, 77]
    return np.vstack([rgb, level]).astype('u1')


def sheet(path, title, rows):
    image = np.zeros((46 + 142 * len(rows), 754, 3), dtype='u1')
    image[:] = [9, 15, 26]
    command = [
        'convert', '-size', f'754x{len(image)}', '-depth', '8', 'rgb:-',
        '-font', 'DejaVu-Sans-Mono', '-pointsize', '13', '-fill', 'white',
        '-annotate', '+12+19', f'{title}  |  Old and new at matched loudness',
        '-annotate', '+12+38', 'Old (16 kHz to 47 Hz, RMS below)',
        '-annotate', '+382+38', 'New (16 kHz to 47 Hz, RMS below)',
    ]
    for i, (name, old, new) in enumerate(rows):
        offset = 65 + i * 142
        n = max(len(old), len(new))
        command += ['-annotate', f'+12+{offset - 4}', f'{name}    {n/RATE:.3f} s']
        image[offset:offset + 116, 12:372] = plot(old, n)
        image[offset:offset + 116, 382:742] = plot(new, n)
    subprocess.run([*command, str(OUT / path)], input=image.tobytes(), check=True)


def measure_rows(data, pairs, new_path, old, name, group, scope):
    def measure(label, x, size):
        row = [label, group, scope, size, len(x) / RATE, peak(x), loud(x), x.mean(), x[0], x[-1], *bands(x)]
        data.append(row)
        return row

    if old is not None:
        measure(name + ' (old)', old, 0)
    for i, path in enumerate(new_path):
        new = decode(path)
        row = measure(path.stem, new, path.stat().st_size)
        if group in ('enemy', 'machine'):
            _, _, _, size, duration, tp, lu, dc, first, last, *_ = row
            if (size > 60000 or not .04 <= duration <= 6 or tp > -1.5 or abs(lu + 18) > 1
                    or abs(dc) > .001 or max(abs(first), abs(last)) > .002):
                raise ValueError(f'Outside shipping limits: {row[:10]}')
        if i == 0 and old is not None:
            pairs.append((name, *paired(old, new)))


def rms_band(x, frequency, window):
    cut = x[RATE:RATE + int(window * RATE)]
    freq = np.fft.rfftfreq(len(cut), 1 / RATE)
    p = abs(np.fft.rfft(cut * np.hanning(len(cut)))) ** 2
    return db(p[(freq >= frequency / (2 ** (1 / 6))) & (freq <= frequency * (2 ** (1 / 6)))].sum())


def report_mix(pcm):
    mix = json.loads((pcm / 'mix.json').read_text())
    for item, frequency, window in zip(mix, (2550, 3300, 4200, 5400, 2850), (.36, .60, .57, .53, .53)):
        sector = item['sector']
        fight = np.fromfile(pcm / f'sector-{sector}-fight.f32', '<f4')
        bed = np.fromfile(pcm / f'sector-{sector}-bed.f32', '<f4')
        item['bandHz'] = frequency
        item['windowSeconds'] = window
        item['warningOverBedDb'] = round(float(rms_band(fight - bed, frequency, window)
                                             - rms_band(bed, frequency, window)), 2)
        item['mixOverBedDb'] = round(float(rms_band(fight, frequency, window)
                                         - rms_band(bed, frequency, window)), 2)
        wav(f'sector-{sector}-fight.wav', fight)
    (OUT / 'mix.json').write_text(json.dumps(mix, indent=2) + '\n')
    print(json.dumps(mix, indent=2))
    if any(item['warningOverBedDb'] < 3 or item['mixOverBedDb'] < 3
           or item['maxReduction'] >= 3 or item['maxBusy'] >= 28 or item['errors'] for item in mix):
        raise ValueError('Crowded mix did not meet the warning, limiter or voice budget')


def review(pcm):
    OUT.mkdir(parents=True, exist_ok=True)
    data = [['cue', 'group', 'scope', 'bytes', 'seconds', 'dBTP', 'LUFS', 'DC', 'first', 'last',
             *(f'{b:g} Hz dB share' for b in BANDS)]]
    sections = {i: [] for i in range(6)}
    for name, group, sector, *_ in cues():
        trial = name == 'distant_machinery'
        paths = (OUT / 'machines' if trial else ASSETS / group).glob(f'{snake(name)}_*.ogg')
        paths = sorted(paths)
        if len(paths) != 4:
            raise ValueError(f'{name}: expected four takes')
        baseline = 'amb-maglev_pass' if trial else name
        old = np.fromfile(pcm / f'{baseline}.f32', '<f4').astype(float)
        scope = 'review' if trial else f'sector-{sector}' if sector else 'core'
        measure_rows(data, sections[sector], paths, old, name, group, scope)
    weather = []
    layers = ('rain_sheet_metal', 'rain_asphalt', 'rain_on_glass', 'drips', 'wind_gantry', None)
    for name, layer in zip(NAMES, layers):
        old = np.fromfile(pcm / f'amb-{layer}.f32', '<f4') if layer else None
        measure_rows(data, weather, [OUT / 'textures' / f'{name}.ogg'], old, name, 'weather', 'review')
    with (OUT / 'measurements.csv').open('w', newline='') as stream:
        csv.writer(stream).writerows(data)
    links = []
    for sector, rows in sections.items():
        name = f'sector-{sector}' if sector else 'machines'
        title = f'Sector {sector}' if sector else 'Machines'
        demo = np.concatenate([
            x for _, old, new in rows for x in (old, np.zeros(21600), new, np.zeros(31200))
        ])
        wav(f'{name}.wav', demo)
        links.append(f'<section><h2>{title}</h2><audio controls preload="none" src="{name}.wav"></audio>')
        if sector:
            links.append(f'<p>Crowded mix</p><audio controls preload="none" src="{name}-fight.wav"></audio>')
        for i in range(0, len(rows), 6):
            path = f'{name}-{i // 6 + 1}.png'
            sheet(path, title, rows[i:i + 6])
            links.append(f'<p><a href="{path}">Spectrogram sheet {i // 6 + 1}</a></p>')
        links.append('</section>')
    sheet('weather.png', 'Weather candidates', weather)
    for name, old, new in weather:
        wav(f'{name}-comparison.wav', np.concatenate([old, np.zeros(21600), new]))
    links.append('<h2>Weather candidates</h2><p><a href="weather.png">Spectrograms and levels</a> · <a href="textures/seams.csv">Loop seam measurements</a></p>')
    for name in NAMES:
        links.append(f'<p>{escape(name.replace("_", " ").capitalize())}</p>')
        if name != 'thunder':
            links.append(f'<audio controls preload="none" src="{name}-comparison.wav"></audio>')
        links.append(f'<audio controls loop preload="none" src="textures/{name}.ogg"></audio>')
    (OUT / 'index.html').write_text(
        '<!doctype html><meta charset="utf-8"><title>Collex world sound review</title>'
        '<style>body{background:#121c27;color:#edf2f7;font:16px system-ui;max-width:760px;margin:2em auto}'
        'a{color:#9ed8f0}section{border-bottom:1px solid #526474}audio{width:100%;margin-bottom:.5em}</style>'
        '<h1>World sound review</h1><p>Each demo alternates the generated cue and the new cue, with a pause.</p>'
        '<p><a href="measurements.csv">Decoded measurements</a> · <a href="mix.json">Crowded mix measurements</a></p>'
        + '\n'.join(links)
    )
    report_mix(pcm)


if __name__ == '__main__':
    review(Path(sys.argv[1]))
