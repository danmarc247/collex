/**
 * Exact periodic 3.00 s (72-frame) architectural loop generator from a Ming still.
 * Applies slow, subtle, strictly periodic motion (radial rib breath, sweeping light beam,
 * vertical stream flow, or magnetic field wave — never dancing particles), grades every
 * frame with locked frame-0 OKLab levels to the Zone's two hues, and encodes silent VP9 WebM.
 *   node scripts/media/animate-still.mjs <rawStill.png> <place> <mode> <out.webm> [crf=38]
 * Modes: lenses | furnace | iris | rollers | beam | ferro | shaft
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { toLab } from './colour.mjs';
import { grade, LOOK, levelsOf } from './grade.mjs';
import { PICTURES } from './pictures.data.mjs';

const [srcPath, place, mode, outFile, crfArg = '38'] = process.argv.slice(2);
if (!srcPath || !place || !mode || !outFile) {
  throw new Error('usage: animate-still.mjs <rawStill.png> <place> <mode> <out.webm> [crf]');
}

const width = 960;
const height = 480;
const frames = 72; // 3.00 s at 24 fps
const crf = Number(crfArg);
const own = { ...PICTURES[place]?.look };
const look = { ...LOOK, ...own };

const base = await sharp(srcPath)
  .removeAlpha()
  .toColourspace('srgb')
  .resize(width, height, { fit: 'cover' })
  .raw()
  .toBuffer();

// Lock OKLab levels on frame 0 so the loop never pumps in brightness.
const n = width * height;
const light0 = new Float32Array(n);
for (let i = 0; i < n; i++) {
  light0[i] = toLab(base[i * 3] / 255, base[i * 3 + 1] / 255, base[i * 3 + 2] / 255)[0];
}
const locked = levelsOf(light0, look);

const clampByte = (v) => (v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v));

function sampleBilinear(src, sx, sy, outBuf, dstIdx, gain) {
  const x = Math.min(width - 1.001, Math.max(0, sx));
  const y = Math.min(height - 1.001, Math.max(0, sy));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const i00 = (y0 * width + x0) * 3;
  const i10 = i00 + 3;
  const i01 = i00 + width * 3;
  const i11 = i01 + 3;
  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;
  for (let c = 0; c < 3; c++) {
    const val = src[i00 + c] * w00 + src[i10 + c] * w10 + src[i01 + c] * w01 + src[i11 + c] * w11;
    outBuf[dstIdx + c] = clampByte(val * gain);
  }
}

function renderFrame(t) {
  const phase = t * Math.PI * 2;
  const s1 = Math.sin(phase);
  const c1 = Math.cos(phase);
  const buf = Buffer.allocUnsafe(base.length);
  const cx = width * 0.5;
  const cy = height * 0.5;

  for (let y = 0; y < height; y++) {
    const ny = (y - cy) / cy; // -1..1
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const nx = (x - cx) / cx; // -1..1
      const u = x / width;
      let sx = x;
      let sy = y;
      let gain = 1;

      if (mode === 'lenses') {
        // Subtle optical breathing + soft diagonal light sweep across dark glass barrels.
        const r = Math.hypot(nx * 1.4, ny);
        const breath = 1 - 0.012 * s1 * Math.exp(-r * 0.8);
        sx = cx + (x - cx) * breath;
        sy = cy + (y - cy) * breath;
        const wave = Math.sin(phase - (u * 1.4 + v * 0.7) * Math.PI * 2);
        gain = 0.88 + 0.18 * (0.5 + 0.5 * wave);
      } else if (mode === 'furnace') {
        // Rib cage breathes outward/inward + molten center stream ripples smoothly downward.
        const inStream = Math.exp(-((u - 0.37) ** 2) / 0.008) * (1 - Math.max(0, v - 0.72) * 3.5);
        const rib = 1 - inStream;
        sx = x - nx * 4.5 * s1 * rib;
        sy = y + Math.sin(phase - v * Math.PI * 4) * 6.0 * inStream * Math.sin(v * Math.PI);
        const pulse = 0.9 + 0.16 * (0.5 + 0.5 * Math.sin(phase - v * Math.PI * 2));
        gain = pulse + 0.12 * inStream * (0.5 + 0.5 * c1);
      } else if (mode === 'iris') {
        // Concentric shutter blades breathe radially with a smooth circumferential light sweep.
        const dx = x - width * 0.42;
        const dy = y - height * 0.56;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const twist = 0.022 * s1 * Math.min(1, dist / 240);
        const scale = 1 - 0.014 * c1;
        sx = width * 0.42 + (dx * Math.cos(twist) - dy * Math.sin(twist)) * scale;
        sy = height * 0.56 + (dx * Math.sin(twist) + dy * Math.cos(twist)) * scale;
        const sweep = 0.86 + 0.22 * (0.5 + 0.5 * Math.cos(ang - phase));
        gain = sweep;
      } else if (mode === 'rollers') {
        // Crisp diagonal shadow bands gliding across clean folded vellum sheets.
        sx = x + 2.2 * s1 * Math.sin(v * Math.PI);
        sy = y + 1.4 * c1 * Math.sin(u * Math.PI);
        const band = 0.84 + 0.24 * (0.5 + 0.5 * Math.sin((u * 1.1 + v * 0.9) * Math.PI * 2 - phase));
        gain = band;
      } else if (mode === 'beam') {
        // Hard diagonal cold light beam sweeping smoothly across buckled lattice mast.
        sx = x + 1.5 * s1 * (1 - Math.abs(ny));
        sy = y + 1.8 * s1 * Math.sin(u * Math.PI);
        const diag = u * 0.85 + v * 0.55;
        const beam = Math.sin(diag * Math.PI * 2 - phase);
        gain = 0.78 + 0.34 * (0.5 + 0.5 * beam);
      } else if (mode === 'ferro') {
        // Magnetic wave rippling horizontally across opposing ferrofluid spikes.
        const wave = Math.sin(u * Math.PI * 4 - phase);
        sy = y + ny * 6.5 * wave * (1 - Math.abs(ny) * 0.45);
        sx = x + 2.0 * Math.cos(u * Math.PI * 2 - phase);
        gain = 0.88 + 0.2 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2 - phase));
      } else if (mode === 'shaft') {
        // Nested toothed rings breathing in depth with a slow angular specular sweep.
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const ringDir = Math.sin(dist * 0.045) >= 0 ? 1 : -1;
        const twist = 0.025 * ringDir * s1 * Math.min(1, dist / 200);
        sx = cx + (dx * Math.cos(twist) - dy * Math.sin(twist));
        sy = cy + (dx * Math.sin(twist) + dy * Math.cos(twist));
        const depthPulse = 0.84 + 0.24 * (0.5 + 0.5 * Math.sin(dist * 0.032 - phase));
        const rimSweep = 0.92 + 0.14 * (0.5 + 0.5 * Math.cos(ang * 2 - phase));
        gain = depthPulse * rimSweep;
      }

      sampleBilinear(base, sx, sy, buf, (y * width + x) * 3, gain);
    }
  }
  return buf;
}

const work = mkdtempSync(path.join(tmpdir(), 'collex-anim-'));
try {
  for (let i = 0; i < frames; i++) {
    const raw = renderFrame(i / frames);
    const { out } = grade(raw, width, height, place, own, locked);
    await sharp(out, { raw: { width, height, channels: 3 } })
      .png({ compressionLevel: 1 })
      .toFile(path.join(work, `f_${String(i).padStart(4, '0')}.png`));
  }
  const comment = `AI-generated (model-made) Ming Image 0.2 still animated into a seamless 3.00s periodic loop (${mode}) for Collex (${place}); graded to Zone palette`;
  const run = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-framerate',
      '24',
      '-i',
      path.join(work, 'f_%04d.png'),
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-pix_fmt',
      'yuv420p',
      '-threads',
      '8',
      '-row-mt',
      '1',
      '-speed',
      '2',
      '-g',
      String(frames),
      '-crf',
      String(crf),
      '-b:v',
      '0',
      '-metadata',
      `comment=${comment}`,
      '-metadata',
      `title=${place}`,
      outFile,
    ],
    { stdio: 'inherit' },
  );
  if (run.status !== 0) throw new Error(`ffmpeg failed (${run.status})`);
  const kb = Math.round(statSync(outFile).size / 1024);
  console.log(`animated ${outFile}: ${frames} frames (3.00s), ${kb} KB, mode=${mode}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
