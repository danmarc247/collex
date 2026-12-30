/**
 * Grades a raw folder of PNG frames to its Zone palette with locked frame-0 levels (no pumping),
 * blends the tail smoothly into the head over `fade` frames so the loop seam is invisible, and
 * encodes a silent VP9 WebM with provenance metadata.
 *   node scripts/media/pack-film.mjs <framesDir> <place> <out.webm> <modelLabel> [width=1280] [height=640] [crf=34]
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { toLab } from './colour.mjs';
import { grade, LOOK, levelsOf } from './grade.mjs';
import { PICTURES } from './pictures.data.mjs';

const [dir, place, outFile, modelLabel = 'LTX-2.5', wArg = '1280', hArg = '640', crfArg = '34'] =
  process.argv.slice(2);
if (!dir || !place || !outFile) {
  throw new Error('usage: pack-film.mjs <framesDir> <place> <out.webm> [modelLabel] [w] [h] [crf]');
}
const width = Number(wArg);
const height = Number(hArg);
const crf = Number(crfArg);
const own = { ...PICTURES[place]?.look };
const look = { ...LOOK, ...own };

let frameDir = dir;
let extractedTmp = null;
if (statSync(dir).isFile()) {
  extractedTmp = mkdtempSync(path.join(tmpdir(), 'collex-src-'));
  const extRun = spawnSync('ffmpeg', ['-v', 'error', '-i', dir, path.join(extractedTmp, 'f_%04d.png')], {
    stdio: 'inherit',
  });
  if (extRun.status !== 0) throw new Error(`ffmpeg extract failed (${extRun.status})`);
  frameDir = extractedTmp;
}

const pngs = readdirSync(frameDir)
  .filter((f) => f.endsWith('.png'))
  .sort();
if (pngs.length < 30) throw new Error(`too few frames in ${frameDir}: ${pngs.length}`);

// Drop the final duplicate keyframe if first and last were both pinned to the same still,
// then crossfade the final `fade` frames onto the opening `fade` frames for a mathematically smooth loop.
const fade = Math.min(8, Math.floor(pngs.length / 8));
const rawFrames = [];
for (const f of pngs) {
  const buf = await sharp(path.join(frameDir, f))
    .removeAlpha()
    .toColourspace('srgb')
    .resize(width, height, { fit: 'cover' })
    .raw()
    .toBuffer();
  rawFrames.push(buf);
}
if (extractedTmp) rmSync(extractedTmp, { recursive: true, force: true });

// Compute locked levels from frame 0 so brightness never pumps across the loop.
const n = width * height;
const light0 = new Float32Array(n);
for (let i = 0; i < n; i++) {
  light0[i] = toLab(
    rawFrames[0][i * 3] / 255,
    rawFrames[0][i * 3 + 1] / 255,
    rawFrames[0][i * 3 + 2] / 255,
  )[0];
}
const locked = levelsOf(light0, look);

// Loop count: keep `total = rawFrames.length - fade` frames, crossfading tail into head in raw space BEFORE
// grading (so grading's hard two-hue ramp never creates an intermediate third hue during the blend!).
const total = rawFrames.length - fade;
const blended = [];
for (let i = 0; i < total; i++) {
  if (i < fade) {
    // Cosine crossfade: at i=0, t=0.5 (or smooth ramp from tail[i] -> head[i])
    // Wait: to make frame[total-1] -> frame[0] seamless:
    // At i=0 we want 100% of rawFrames[total] (tail start) -> transitioning smoothly to rawFrames[fade] at i=fade!
    const alpha = 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / fade);
    const a = rawFrames[total + i];
    const b = rawFrames[i];
    const mix = Buffer.allocUnsafe(a.length);
    for (let k = 0; k < a.length; k++) mix[k] = Math.round(a[k] * (1 - alpha) + b[k] * alpha);
    blended.push(mix);
  } else {
    blended.push(rawFrames[i]);
  }
}

const work = mkdtempSync(path.join(tmpdir(), 'collex-film-'));
try {
  for (let i = 0; i < blended.length; i++) {
    const { out } = grade(blended[i], width, height, place, own, locked);
    await sharp(out, { raw: { width, height, channels: 3 } })
      .png({ compressionLevel: 1 })
      .toFile(path.join(work, `f_${String(i).padStart(4, '0')}.png`));
  }
  const comment = `AI-generated (model-made) silent loop with ${modelLabel} for Collex (${place}); graded to Zone palette`;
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
      String(blended.length),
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
  console.log(
    `packed ${outFile}: ${blended.length} frames (${(blended.length / 24).toFixed(2)}s), ${kb} KB, ${modelLabel}`,
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
