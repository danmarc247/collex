import { statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { B6_AMBIENTCG_IDS } from './fetch-ambientcg-b6.mjs';

const outDir = join('public', 'assets', 'textures');
let allOk = true;

for (const id of B6_AMBIENTCG_IDS) {
  const paths = {
    color: join(outDir, `acg_b6_${id}_color.webp`),
    orm: join(outDir, `acg_b6_${id}_orm.webp`),
    normal: join(outDir, `acg_b6_${id}_normal.webp`),
  };

  for (const [_k, p] of Object.entries(paths)) {
    try {
      const st = statSync(p);
      if (st.size === 0) {
        console.error(`ERROR: ${p} is 0 bytes`);
        allOk = false;
      } else {
        console.log(`${p}: ${st.size} bytes`);
      }
    } catch (_e) {
      console.error(`ERROR: missing ${p}`);
      allOk = false;
    }
  }

  // Check AO channel (Red channel of ORM) has non-zero values
  try {
    const ormPath = paths.orm;
    const { data, info } = await sharp(ormPath).raw().toBuffer({ resolveWithObject: true });
    let nonZeroAo = 0;
    for (let i = 0; i < info.width * info.height; i++) {
      if (data[i * 3] > 0) nonZeroAo++;
    }
    console.log(`AO check for ${id}: ${nonZeroAo} / ${info.width * info.height} pixels have non-zero AO`);
    if (nonZeroAo === 0) {
      console.error(`ERROR: ${id} has completely black AO!`);
      allOk = false;
    }
  } catch (e) {
    console.error(`ERROR checking AO for ${id}:`, e);
    allOk = false;
  }
}

if (!allOk) {
  console.error('Verification failed!');
  process.exit(1);
} else {
  console.log('All 18 WebP files verified successfully!');
}
