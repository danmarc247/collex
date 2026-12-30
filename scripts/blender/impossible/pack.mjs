/**
 * Packs a baked model (forge.py) as the file of the game: one skinned mesh, one material, a bone per moving part,
 * three WebP maps, Meshopt. The facts and the movements lie in the extras of the mesh node.
 *
 *     node scripts/blender/impossible/pack.mjs <id>...
 */
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const SIZE = 1024;
const LIMIT = { weapon: 5000, armour: 1500, bytes: 1024 * 1024 };
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** `less`: how much finer detail the pictures give up, for a model with so many corners that it would be too large. */
async function pack(id, less = 0) {
  const from = `${process.env.HOME}/.cache/collex/impossible/${id}`;
  const { corners, faces, ...facts } = JSON.parse(fs.readFileSync(`${from}/mesh.json`, 'utf8'));
  const triangles = faces.length / 3;
  const armour = ['head', 'chest', 'gloves', 'boots'].includes(facts.kind);
  if (triangles > (armour ? LIMIT.armour : LIMIT.weapon)) throw Error(`${id}: ${triangles} triangles`);
  const read = (name) =>
    sharp(`${from}/${name}.png`).resize(SIZE, SIZE, { kernel: 'cubic' }).removeAlpha().raw().toBuffer();
  const [colour, mask, relief, shade] = await Promise.all(['colour', 'mask', 'relief', 'shade'].map(read));
  const [pigment, finish, slope] = [0, 1, 2].map(() => Buffer.alloc(SIZE * SIZE * 3));
  const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (let i = 0; i < SIZE * SIZE * 3; i += 3) {
    const lamp = mask[i + 2] / 255;
    // The hollows are dark in the colour as well: most light of the game has no direction to be hidden from.
    const deep = lamp + (1 - lamp) * (0.32 + 0.68 * (shade[i] / 255));
    for (let k = 0; k < 3; k++) pigment[i + k] = Math.round(255 * srgb((colour[i + k] / 255) ** 2.2 * deep));
    finish[i] = shade[i];
    finish[i + 1] = mask[i];
    finish[i + 2] = mask[i + 1];
    slope[i] = relief[i];
    slope[i + 1] = relief[i + 1];
    slope[i + 2] = mask[i + 2];
  }
  const raw = { raw: { width: SIZE, height: SIZE, channels: 3 } };
  const doc = new Document();
  const buffer = doc.createBuffer();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const picture = async (name, data, quality) =>
    doc
      .createTexture(name)
      .setMimeType('image/webp')
      .setImage(
        await sharp(data, raw)
          .webp({ quality: quality - less, effort: 6, smartSubsample: true })
          .toBuffer(),
      );
  const material = doc
    .createMaterial('impossible')
    .setBaseColorTexture(await picture('colour', pigment, 88))
    .setMetallicRoughnessTexture(await picture('finish', finish, 84))
    .setNormalTexture(await picture('relief', slope, 90));
  const flat = (from, n) => new Float32Array(corners.flatMap((c) => c.slice(from, from + n)));
  const attribute = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const joints = new Uint8Array(corners.length * 4);
  const weights = new Float32Array(corners.length * 4);
  corners.forEach((c, i) => {
    joints[i * 4] = c[8];
    weights[i * 4] = 1;
  });
  const primitive = doc
    .createPrimitive()
    .setIndices(attribute('SCALAR', new Uint16Array(faces)))
    .setAttribute('POSITION', attribute('VEC3', flat(0, 3)))
    .setAttribute('NORMAL', attribute('VEC3', flat(3, 3)))
    .setAttribute('TEXCOORD_0', attribute('VEC2', flat(6, 2)))
    .setAttribute('JOINTS_0', attribute('VEC4', joints))
    .setAttribute('WEIGHTS_0', attribute('VEC4', weights))
    .setMaterial(material);
  const skin = doc.createSkin('parts');
  const root = doc.createNode('part0');
  skin.addJoint(root);
  facts.moves.forEach((m, i) => {
    const at = m.pivot.map((v) => v / 1000);
    const bone = doc.createNode(`part${i + 1}`).setTranslation(at);
    root.addChild(bone);
    skin.addJoint(bone);
  });
  const inverse = new Float32Array((facts.moves.length + 1) * 16);
  for (let j = 0; j <= facts.moves.length; j++) {
    inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], j * 16);
    if (j)
      inverse.set(
        facts.moves[j - 1].pivot.map((v) => -v / 1000),
        j * 16 + 12,
      );
  }
  skin.setInverseBindMatrices(attribute('MAT4', inverse));
  // `reach` of a drift is a length: metres in the file.
  const moves = facts.moves.map((m) => ({
    ...m,
    pivot: m.pivot.map((v) => v / 1000),
    reach: m.kind === 'drift' ? m.reach / 1000 : m.reach,
  }));
  const mesh = doc.createMesh(id).addPrimitive(primitive);
  const node = doc
    .createNode(id)
    .setMesh(mesh)
    .setSkin(skin)
    .setExtras({ ...facts, moves, triangles });
  doc.createScene(id).addChild(root).addChild(node);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  const target = `public/assets/arsenal/${id}.glb`;
  fs.mkdirSync('public/assets/arsenal', { recursive: true });
  const bytes = await io.writeBinary(doc);
  if (bytes.length > LIMIT.bytes && less < 8) return pack(id, less + 2);
  if (bytes.length > LIMIT.bytes) throw Error(`${id}: ${bytes.length} bytes`);
  fs.writeFileSync(target, bytes);
  console.log(
    `${id}: ${triangles} triangles, ${facts.moves.length} moving, ${(bytes.length / 1024).toFixed(0)} KB`,
  );
}
for (const id of process.argv.slice(2)) await pack(id);
