/**
 * Writes the two hanging figures that scripts/blender/weapons/hanging.py has built and baked:
 *   blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/forge.py -- hanging.witness 1024
 *   node scripts/forge-reliquary.mjs
 * public/assets/field/{witness,trace}[_mid].glb: one mesh with baked maps, one for the lit slits.
 */
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

for (const name of ['witness', 'trace']) {
  const from = `${process.env.HOME}/.cache/collex/arsenal/${name}`;
  const { paints, models } = JSON.parse(fs.readFileSync(`${from}/game.json`, 'utf8'));
  const { corners, faces } = models[name];
  for (const [suffix, size, qColor, qNormal, qFinish] of [
    ['', 1024, 72, 70, 60],
    ['_mid', 1024, 64, 60, 52],
  ]) {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const picture = async (label, file, quality) =>
      doc
        .createTexture(label)
        .setMimeType('image/webp')
        .setImage(await (await file).resize(size, size).webp({ quality, effort: 6 }).toBuffer());
    // glTF keeps roughness in green and metal in blue. Smooth places of the bake are bare metal.
    const rough = await sharp(`${from}/rough.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < rough.data.length; i += 3) {
      rough.data[i + 2] = rough.data[i + 1] < 90 ? 230 : 70;
      rough.data[i] = 255;
    }
    const { width, height } = rough.info;
    const shell = doc
      .createMaterial('Shell')
      .setBaseColorTexture(await picture('color', sharp(`${from}/color.png`).removeAlpha(), qColor))
      .setNormalTexture(await picture('normal', sharp(`${from}/relief.png`).removeAlpha(), qNormal))
      .setMetallicRoughnessTexture(
        await picture('finish', sharp(rough.data, { raw: { width, height, channels: 3 } }), qFinish),
      );
    const light = [16, 8, 0].map((s) => linear(((0xf5f5f7 >> s) & 255) / 255));
    const slit = doc.createMaterial('Slit').setBaseColorFactor([0, 0, 0, 1]).setEmissiveFactor(light);
    const mesh = doc.createMesh(name);
    for (const lit of [false, true]) {
      const triangles = [];
      for (let i = 0; i < faces.length; i += 3)
        if (paints[corners[faces[i]][8]].at(-1) > 0 === lit) triangles.push(...faces.slice(i, i + 3));
      const own = [...new Set(triangles)];
      const place = new Map(own.map((corner, i) => [corner, i]));
      const accessor = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buffer);
      const rows = (read) => new Float32Array(own.flatMap((i) => read(corners[i])));
      const part = doc
        .createPrimitive()
        .setMaterial(lit ? slit : shell)
        .setIndices(accessor('SCALAR', new Uint16Array(triangles.map((i) => place.get(i)))))
        .setAttribute(
          'POSITION',
          accessor(
            'VEC3',
            rows((c) => c.slice(0, 3).map((v) => v / 10000)),
          ),
        )
        .setAttribute(
          'NORMAL',
          accessor(
            'VEC3',
            rows((c) => {
              const l = Math.hypot(c[3], c[4], c[5]) || 1;
              return [c[3] / l, c[4] / l, c[5] / l];
            }),
          ),
        );
      if (!lit)
        part.setAttribute(
          'TEXCOORD_0',
          accessor(
            'VEC2',
            rows((c) => [c[6] / 65535, c[7] / 65535]),
          ),
        );
      mesh.addPrimitive(part);
    }
    doc.createScene(name).addChild(doc.createNode(name).setMesh(mesh));
    doc.createExtension(EXTTextureWebP).setRequired(true);
    await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const target = `public/assets/field/${name}${suffix}.glb`;
    await io.write(target, doc);
    console.log(target, `${faces.length / 3} triangles, ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
  }
}
