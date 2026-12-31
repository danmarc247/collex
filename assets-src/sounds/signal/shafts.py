"""Local AILAB ChucK and Csound stems for the two recessed shafts."""
import numpy as np
import kit as k


def shaft(hot, take):
    seed = 8930 + take * 13 + int(hot)
    rng = np.random.default_rng(seed)
    length = 1.84 if hot else 1.19
    x = k.silence(length)
    k.put(x, k.csound(14, length, seed), 0, 1 if hot else .14)
    if hot:
        # Soft, irregular cinder splits behind the grate.
        for i in range(10):
            stem = k.chuck(.065, seed+i, .3, rng.uniform(.72, 1.17), .32, 'hull', 3400, .4)
            k.put(x, k.unit(stem), rng.uniform(.2, 1.47), rng.uniform(.08, .27))
    else:
        # Each pocket vents in a few unequal bubbles, then a smaller answer.
        for i, t in enumerate([.08, .21, .29, .72, .81]):
            stem = k.csound(13, rng.uniform(.066, .16), rng.uniform(126, 276))
            k.put(x, stem, t+rng.uniform(-.02, .02), .6 if i == 0 else rng.uniform(.19, .48))
    return k.tilt(x.mean(axis=0, keepdims=True), low=84, high=4400 if hot else 1740)


if __name__ == '__main__':
    for name in ['fire', 'sump']:
        for take in [1, 2, 3, 4]:
            path = k.ROOT / 'public/assets/sounds/machine' / f'fault_{name}_{take}.ogg'
            rendered = k.master(shaft(name == 'fire', take), path, bitrate='21k', frame_ms=20)
            print(path.name, path.stat().st_size, round(k.loudness(rendered), 2), round(k.peak(rendered[0]), 2))
