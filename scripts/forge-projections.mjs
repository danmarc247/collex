/** Original silent, periodic projections. node scripts/forge-projections.mjs with ffmpeg/libvpx. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';

const { sin, cos, exp, PI } = Math;
const w = 1536,
  h = 768,
  tau = PI * 2,
  frames = 144;
const dir = 'public/assets/transmissions';
mkdirSync(dir, { recursive: true });
const field = new Float32Array(w * h);
const frac = (x) => x - Math.floor(x);
const grain = (i) => frac(43758.5453 * sin(i * 78.233));
function mark(x, y, energy) {
  const a = Math.floor(x),
    b = Math.floor(y);
  if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) return;
  const i = a + b * w,
    u = x - a,
    v = y - b;
  field[i] += (1 - u) * (1 - v) * energy;
  field[i + 1] += u * (1 - v) * energy;
  field[i + w] += (1 - u) * v * energy;
  field[i + w + 1] += u * v * energy;
}
// A swept bundle of wire orbits, with an eclipsing central aperture.
function orbits(t) {
  for (let j = 0; j < 57; j++) {
    const p = t + j * 0.053,
      tilt = 0.36 * sin(p) + 0.37,
      node = 0.55 * cos(t + j * 0.067);
    for (let i = 0; i < 6900; i++) {
      const a = (tau * i) / 6900,
        x = cos(a) * (240 + j * 2),
        y = sin(a) * 110,
        z = sin(a) * 200;
      const v = y * cos(tilt) - z * sin(tilt);
      const d = 640 / (760 + y * sin(tilt) + z * cos(tilt));
      const X = x * d * cos(node) - v * d * sin(node),
        Y = x * d * sin(node) + v * d * cos(node);
      if (X * X + Y * Y > 3400)
        mark(w / 2 + 2 * X, h / 2 + 2 * Y, (j % 9 === 0 ? 0.81 : 0.155) * (0.74 + 0.26 * cos(a * 8 - t)));
    }
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3700; i++) {
      const a = (i / 3700) * tau,
        r = 58 + j * 5;
      if (j !== 1 || i % 48 < 14) mark(w / 2 + 2 * r * cos(a), h / 2 + 2 * r * sin(a), 0.21);
    }
}
// 3D point cloud. Every orbit closes after an integer number of turns.
function bloom(t) {
  for (let i = 1; i <= 94000; i++) {
    const a = grain(i) * tau + t,
      r = grain(i + 818) * 0.31 + 0.78,
      b = grain(i + 31) * tau;
    const l = 79 + 42 * cos(3 * a + 2 * t) + 21 * sin(5 * b - 2 * a);
    const x = cos(a) * (117 + l * cos(b) * r),
      y = l * sin(b) * r,
      z = sin(a) * (117 + l * cos(b) * r);
    const tilt = 0.43 + 0.19 * sin(t),
      d = 700 / (800 + z * cos(tilt) + y * sin(tilt));
    mark(
      w / 2 + 2 * d * x * 1.41,
      h / 2 + 2 * d * (y * cos(tilt) - z * sin(tilt)),
      (i % 41 === 0 ? 4 : 0.62) * d * d,
    );
  }
}
// Backlit kinetic shutters. Finite source width keeps the shadows soft.
function shutters(t) {
  for (let x = 0; x < w; x++) {
    const a = (x / w) * tau,
      q = cos(a * 5 + t) * 0.36 + cos(2 * a - t) * 0.14;
    for (let y = 0; y < h; y++) {
      const v = y / h,
        penumbra = 0.5 + 0.46 * cos(3 * tau * v + q + sin(t) * 0.5);
      const slat = 0.54 + 0.46 * cos(a * 5 + sin(v * tau + t) * 0.55);
      const density = 0.1 + 0.91 * (1 - penumbra * slat) * (0.76 + 0.24 * cos(x * 0.65));
      field[x + w * y] = density * density * 1.5;
    }
  }
}
function plate(fn, i) {
  field.fill(0);
  fn((tau * i) / frames);
  const pixels = Buffer.alloc(w * h);
  for (let j = 0; j < field.length; j++) {
    const x = j % w,
      y = Math.floor(j / w);
    const falloff = 1 - 0.19 * ((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2);
    pixels[j] = Math.min(255, 6 + Math.round(247 * (1 - exp(-field[j] * 1.65)) * falloff + grain(j) * 4));
  }
  return pixels;
}
for (const fn of [orbits, bloom, shutters]) {
  const first = plate(fn, 0),
    wrap = plate(fn, frames);
  if (first.some((v, i) => Math.abs(v - wrap[i]) > 1)) throw Error('loop boundary');
  const stream = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'gray',
      '-s',
      `${w}x${h}`,
      '-r',
      '24',
      '-i',
      '-',
      '-an',
      '-vf',
      fn === bloom ? 'gblur=sigma=2.1' : fn === orbits ? 'gblur=sigma=.74' : 'null',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libvpx-vp9',
      '-threads',
      '4',
      '-row-mt',
      '1',
      '-speed',
      '3',
      '-g',
      String(frames),
      '-crf',
      '34',
      '-b:v',
      '0',
      `${dir}/${fn.name}.webm`,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = once(stream, 'exit');
  for (let i = 0; i < frames; i++) if (!stream.stdin.write(plate(fn, i))) await once(stream.stdin, 'drain');
  stream.stdin.end();
  if ((await done)[0]) throw Error(fn.name);
  console.log(fn.name);
}
