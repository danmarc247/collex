/** Run after regenerating untextured landmarks. The anchor shader consumes the
 * same linear vertex data it would otherwise bake at load time.
 * Usage: node scripts/bake-landmark-materials.mjs [destination [source]] */
import assert from 'node:assert/strict';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { validateBytes } from 'gltf-validator';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const source = process.argv[3] ?? 'public/assets/landmarks';
const dest = process.argv[2] ?? source;
await mkdir(dest, { recursive: true });
const primitives = (root) => root.listMeshes().flatMap((mesh) => mesh.listPrimitives());
for (const name of (await readdir(source)).sort()) {
  if (!name.endsWith('.glb')) continue;
  const doc = await io.read(join(source, name));
  const root = doc.getRoot();
  const materials = root.listMaterials();
  if (materials.length <= 1 || root.listTextures().length) continue;
  const shared = doc.createMaterial('landmark');
  const buffer = root.listBuffers()[0];
  const expected = [];
  for (const prim of primitives(root)) {
    const mat = prim.getMaterial();
    assert.equal(mat.getAlphaMode(), 'OPAQUE');
    const strength = mat.getExtension('KHR_materials_emissive_strength')?.getEmissiveStrength() ?? 1;
    const count = prim.getAttribute('POSITION').getCount();
    const values = {
      COLOR_0: mat.getBaseColorFactor().slice(0, 3),
      _EMISSIVE: mat.getEmissiveFactor().map((v) => v * strength),
      _PBR: [mat.getRoughnessFactor(), mat.getMetallicFactor()],
    };
    for (const [key, value] of Object.entries(values)) {
      assert.equal(prim.getAttribute(key), null);
      const array = new Float32Array(count * value.length);
      for (let i = 0; i < count; i++) array.set(value, i * value.length);
      prim.setAttribute(
        key,
        doc.createAccessor().setBuffer(buffer).setType(`VEC${value.length}`).setArray(array),
      );
    }
    expected.push(prim);
    prim.setMaterial(shared);
  }
  for (const mat of materials) mat.dispose();
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const data = await io.writeBinary(doc);
  const report = await validateBytes(data);
  assert.equal(report.issues.numErrors, 0, JSON.stringify(report.issues.messages.slice(0, 3)));
  const result = (await io.readBinary(data)).getRoot();
  assert.equal(result.listMaterials().length, 1);
  const actual = primitives(result);
  assert.equal(actual.length, expected.length);
  for (const [i, p] of actual.entries()) {
    assert.deepEqual(p.getIndices()?.getArray(), expected[i].getIndices()?.getArray());
    for (const key of expected[i].listSemantics()) {
      assert.deepEqual(p.getAttribute(key).getArray(), expected[i].getAttribute(key).getArray());
    }
  }
  await writeFile(join(dest, name), data);
  console.log(name, data.length);
}
