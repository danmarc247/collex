/**
 * The textures of a minor enemy, for scripts/forge-figures.mjs. `scripts/blender/figure_bake.py` writes them to
 * the cache; here they become corners of the model and compressed pictures in `public/assets/enemies/maps/`.
 *
 * Attributes of a textured body, next to those of a plain one:
 *   TEXCOORD_0  place on the two maps of the body
 *   _SKIN       material (number of the layer in the library), then cosine and sine of the turn of the
 *               grain, times its repeats across the map
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** What the bake left for this body, or null. A bake of another state of the body stops the export. */
export function readSkin(cache, id, raw) {
  const file = path.join(cache, `skin-${id}.json`);
  if (!fs.existsSync(file)) return null;
  const skin = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (skin.stamp !== createHash('sha1').update(raw).digest('hex'))
    throw new Error(`${id}: the body changed after its bake. Run scripts/blender/figure_bake.py -- ${id}`);
  return skin;
}

/** The third value of a finish is a light from a half up. On a skinned piece it holds the street dirt, kept below that. */
const DIRT_MOST = 0.49;

/**
 * One piece with its place on the maps. Its shade lies in the maps, so the colour stays that of the paint. `shaded`
 * adds the shade as a fourth number of the colour, for a body that is also drawn without its maps.
 */
export function skinnedPiece(piece, corners, toJoint, shaded = false) {
  const paint = shaded ? 4 : 3;
  const count = piece.tri.length;
  const pos = new Float32Array(count * 3);
  const color = new Float32Array(count * paint);
  const finish = new Float32Array(count * 3);
  const skin = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = piece.tri[i];
    const face = Math.floor(i / 3);
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = piece.pos[v * 3 + k];
    color.set(shaded ? [...piece.color, piece.ao[v]] : piece.color, i * paint);
    finish.set([piece.rough, piece.metal, Math.min(DIRT_MOST, piece.grime[v])], i * 3);
    skin.set([corners.layer, corners.grain[face * 2], corners.grain[face * 2 + 1]], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(corners.normal), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, paint));
  geo.setAttribute('finish', new THREE.BufferAttribute(finish, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(corners.uv), 2));
  geo.setAttribute('skin', new THREE.BufferAttribute(skin, 3));
  geo.applyMatrix4(toJoint);
  return mergeVertices(geo, 1e-5);
}

/** The corner that the crowd version reads: flat and unprinted, open, neither worn nor dirty (figureSkins.test.ts). */
const isClean = (name, [r, g, b]) =>
  name === 'normal' ? Math.hypot(r - 128, g - 128) < 12 && b < 24 : r > 235 && Math.max(g, b) < 24;

/** Writes both maps of a body as pictures that every browser reads. */
export async function packMaps(cache, out, id) {
  const dir = path.join(out, 'maps');
  fs.mkdirSync(dir, { recursive: true });
  // The five bodies of Sector I share a Zone of 10 MB, and so do those of Sector II. The error grows by a tenth, the files shrink by a quarter.
  const less = /^(noir_|foundry_|slag_|ferrofluid_|sodium_)/.test(id) ? 1 : 0;
  // Below 74 the clean corner that the crowd version reads turns grey on some bodies of Sector II.
  const mask = !less ? 80 : /^(foundry_|slag_|ferrofluid_|sodium_)/.test(id) ? 74 : 70;
  // The arc drone is mostly smooth glass and stands a stronger packing.
  // Of a boss two thirds of the pixels carry the soft shade and wear: Sector I has 340 KB left for both maps.
  const boss = id.startsWith('boss_');
  const normal = id === 'sodium_arc_drone' || boss ? 72 : 88 - 8 * less;
  for (const [name, least] of [
    ['normal', normal],
    ['mask', boss ? 72 : mask],
  ]) {
    const to = path.join(dir, `${id}_${name}.webp`);
    // Packing smears neighbours into the clean corner, a little differently for every picture: then take the next better quality.
    for (let quality = least; quality <= 96; quality += 2) {
      const packed = await sharp(path.join(cache, `skin-${id}_${name}.png`))
        .removeAlpha()
        .resize(id === 'boss_01_ochre_sovereign' && name === 'mask' ? 768 : 1024)
        .webp({ quality, smartSubsample: true, effort: 6 })
        .toBuffer();
      fs.writeFileSync(to, packed);
      if (
        isClean(name, await sharp(packed).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer())
      )
        break;
    }
    console.log(`${id} ${name}: ${(fs.statSync(to).size / 1024).toFixed(0)} KB`);
  }
}
