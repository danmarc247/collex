"""Render the world one-shots to Ogg Opus and validate the decoded assets."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zlib

import numpy as np

SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[2]
sys.path.insert(0, str(ROOT / 'scripts/sound'))
from meter import decode, loud, peak

ROLES = ('move', 'aggro', 'telegraph', 'hurt', 'death')
ROSTERS = {
    1: [('standin', 20), ('runner', 18), ('drone', 30), ('enforcer', 36), ('heretic', 36)],
    2: [('foundry_smelter', 36), ('ferrofluid_hound', 18), ('sodium_arc_drone', 30), ('slag_brute', 38)],
    3: [('refractive_suppressor', 34), ('prism_optic_projector', 32), ('optic_flanker', 16),
        ('monolith_melee_warden', 40)],
    4: [('drafting', 32), ('warden', 38), ('vellum', 16), ('auditor', 34)],
    5: [('weaver', 32), ('arbiter', 38), ('hound', 18)],
}
MACHINES = ('ballast_tink', 'vent_burst', 'story_clank', 'story_stamp', 'exitOpen',
            'story_slate', 'story_click', 'distant_machinery')

# Made with another set of tools in ../signal/bank.py.
ELSEWHERE = {'hurt_runner', 'drafting_hurt', 'warden_hurt', 'vellum_hurt', 'auditor_hurt', 'aggro_refractive_suppressor'}


def cues():
    for sector, roster in ROSTERS.items():
        for kind, (enemy, windup) in enumerate(roster):
            for role in ROLES:
                internal = f'{role}_{enemy}'
                name = internal if sector < 4 else f'{enemy}_{role}'
                if name in ELSEWHERE:
                    continue
                yield name, 'enemy', sector, 'sector1' if sector == 1 else 'enemies', internal, (
                    str(sector), str(kind), str(windup / 60),
                )
    for name in MACHINES:
        yield name, 'machine', 0, 'machines', name, ()


def prepare(samples, boost, ceiling, tail):
    """Preserve linear gain when possible. Round only transients that exceed the peak budget."""
    samples = samples - samples.mean()
    gain = 10 ** ((-18 + boost - loud(samples)) / 20)
    if np.max(abs(samples)) * gain > ceiling:
        lo, hi = gain, gain * 64
        for _ in range(14):
            mid = (lo + hi) / 2
            if loud(ceiling * np.tanh(samples * mid / ceiling)) < -18 + boost:
                lo = mid
            else:
                hi = mid
        samples = ceiling * np.tanh(samples * hi / ceiling)
    else:
        samples = samples * gain
    samples -= samples.mean()
    # Padding gives the Opus decoder room to settle without adding significant cue latency.
    fade = 192
    samples[:fade] *= np.linspace(0, 1, fade)
    samples[-fade:] *= np.linspace(1, 0, fade)
    return np.pad(samples, (960, tail))


def encode(path, samples, bitrate='48k'):
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '1',
         '-i', '-', '-c:a', 'libopus', '-frame_duration', '10', '-b:a', bitrate, '-application', 'audio', str(path)],
        input=samples.astype('<f4').tobytes(), check=True,
    )


def snake(name):
    return re.sub('[A-Z]', lambda m: '_' + m[0].lower(), name)


def render(directory, job, variant):
    name, group, _, score, internal, params = job
    seed = zlib.crc32(name.encode()) % 100000 + (variant - 1) * 7919
    raw = f'{name}_{variant}.wav'
    process = subprocess.run(
        ['chuck', '--silent', '--srate:48000', ':'.join([f'{score}.ck', internal, str(seed), raw, *params])],
        cwd=directory, text=True, capture_output=True, timeout=60, check=True,
    )
    if process.stderr or not (directory / raw).exists():
        raise RuntimeError(f'{name} {variant}: {process.stderr[:650]}')
    output = directory / f'{snake(name)}_{variant}.ogg'
    for highpass in (38, 55, 75, 96):
        samples = np.frombuffer(subprocess.check_output([
            'ffmpeg', '-v', 'error', '-i', str(directory / raw), '-af', f'highpass=f={highpass}',
            '-f', 'f32le', '-',
        ]), '<f4').astype(float)
        boost, ceiling, tail = 0., .69, 4800
        for _ in range(8):
            encode(output, prepare(samples, boost, ceiling, tail))
            decoded = decode(output)
            measured = loud(decoded)
            true_peak = peak(decoded)
            dc = decoded.mean()
            end = max(abs(decoded[0]), abs(decoded[-1]))
            if abs(measured + 18) <= .90 and true_peak <= -1.5 and abs(dc) <= .001 and end <= .002:
                break
            boost += np.clip(-18 - measured, -.8, .8)
            if true_peak > -1.5:
                ceiling *= 10 ** ((-1.85 - true_peak) / 20)
            if abs(dc) > .001 or end > .002:
                tail += 2880
        else:
            continue
        break
    else:
        raise RuntimeError(f'{name} {variant}: {measured:.2f} LUFS, {true_peak:.2f} dBTP, DC {dc:.6f}, end {end:.6f}')
    folder = ROOT / 'public/assets/sounds' / group
    if name == 'distant_machinery':
        folder = ROOT / 'review/2026-12-30/media-sound-world/machines'
    folder.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(output, folder / output.name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('match', nargs='*', help='Render only these exact cue names')
    args = parser.parse_args()
    jobs = [job for job in cues() if not args.match or job[0] in args.match]
    with tempfile.TemporaryDirectory(prefix='collex-world-') as tmp:
        directory = Path(tmp)
        for name in ('world', 'kit'):
            shutil.copyfile(SOURCE / f'{name}.ck', directory / f'{name}.ck')
        setup = (SOURCE / 'run.inc').read_text()
        for score in sorted({job[3] for job in jobs}):
            content = (SOURCE / f'{score}.ck').read_text().replace('//RUN', setup)
            (directory / f'{score}.ck').write_text(content)
        with ThreadPoolExecutor(max_workers=6) as pool:
            futures = [pool.submit(render, directory, job, i)
                       for job in jobs for i in range(1, 5)]
            errors = [future.exception() for future in futures if future.exception()]
            if errors:
                raise SystemExit('\n'.join(map(str, errors)))
    print(f'Rendered {len(jobs) * 4} world recordings')


if __name__ == '__main__':
    main()
