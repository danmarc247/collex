/** Combine original AILAB plates with the periodic wire and particle exposures.
 * Pass the path to the five source plates. The press proof is kept at double resolution. */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const source = process.argv[2];
const dir = 'public/assets/transmissions';
mkdirSync(dir, { recursive: true });
for (const [id, reel, film] of [
  [12402, 'orbits', 'memory'],
  [12403, 'bloom', 'plume'],
  [12404, 'shutters', 'eclipse'],
  [12405, 'shutters', 'nerve'],
  [12406, 'orbits', 'reliquary'],
]) {
  const image = `${source}/${id}.png`;
  const plate = `${source}/${film}-plate.png`;
  await sharp(image).resize(1536, 768).png().toFile(plate);
  // Each shutter travels one full cycle in 144 frames. The plate stays fixed under the optics.
  const fx = `[0:v]format=gbrp[paper];[1:v]scale=1536:768,format=gbrp,eq=brightness=-.02[light];[paper][light]blend=all_mode=screen:all_opacity=${film === 'eclipse' ? 0.22 : film === 'nerve' ? 0.12 : film === 'reliquary' ? 0.25 : 0.48},drawgrid=width=384:height=192:thickness=1:color=black@0.18,drawbox=x=22:y=22:w=1492:h=724:t=1:c=white@0.26,format=yuv420p`;
  const result = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-filter_complex_threads',
      '4',
      '-loop',
      '1',
      '-framerate',
      '24',
      '-i',
      plate,
      '-i',
      `${dir}/${reel}.webm`,
      '-filter_complex',
      fx,
      '-frames:v',
      '144',
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-threads',
      '6',
      '-row-mt',
      '1',
      '-speed',
      '3',
      '-g',
      '144',
      '-crf',
      '30',
      '-b:v',
      '0',
      `${dir}/${film}.webm`,
    ],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) throw Error(film);
  console.log(film);
}
