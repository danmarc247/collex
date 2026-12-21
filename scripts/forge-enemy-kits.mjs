#!/usr/bin/env node
/**
 * Builds the part kits of the named enemies: `public/assets/enemies/parts/<id>.glb`.
 *
 * A kit is a handful of rigid shapes, each bound to exactly one bone of a shared skeleton, so a
 * crowd is drawn instanced (src/game/view/actors/figureBatches.ts). There is no texture: a part
 * names one of the three shared finishes and the kit gives one colour per finish.
 *
 * Limits: 6 part geometries, 2000 triangles for the whole figure, no skin, no texture.
 *
 * Shapes are written in metres in the T-pose of the skeleton (arms out along x at y 1.11, legs at
 * x 0.17, front is +z). A pair is drawn from one geometry. Instances cannot be mirrored (that turns
 * the faces inside out), so the right one is the left one turned half round the body (`turn`, for
 * shapes that look the same from front and back) or moved across (`shift`, for shapes that look the
 * same from left and right).
 *
 * File layout: one mesh node per drawn part, placed as in the T-pose. Node extras: `bone`, `finish`,
 * `local` (column-major matrix from the part to the bone). Scene extras: `skeleton`, `colors`.
 *
 * Usage: node scripts/forge-enemy-kits.mjs [id...]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets', 'enemies', 'parts');
const CLI = path.join(ROOT, 'node_modules', '.bin', 'gltf-transform');
const MAX_PARTS = 6;
const MAX_TRIS = 2000;

const range = (n) => Array.from({ length: n }, (_, i) => i);
const pose = (x, y, z, r = [0, 0, 0], s = [1, 1, 1]) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(...s),
  );

/** One part: shapes merged into a single flat-shaded geometry. */
class Part {
  constructor(finish, bone, pair) {
    this.finish = finish;
    this.bone = bone;
    this.pair = pair;
    this.geos = [];
  }
  add(geo, m) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    this.geos.push(g);
    return this;
  }
  box(w, h, d, x, y, z, r) {
    return this.add(new THREE.BoxGeometry(w, h, d), pose(x, y, z, r));
  }
  /** A box whose top is `kx`, `kz` times as wide as its foot. */
  wedge(w, h, d, kx, kz, x, y, z, r) {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position;
    for (const i of range(p.count)) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * kx, p.getY(i), p.getZ(i) * kz);
    return this.add(g, pose(x, y, z, r));
  }
  cyl(r1, r2, h, x, y, z, r, seg = 8) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), pose(x, y, z, r));
  }
  ico(r, x, y, z, s = [1, 1, 1], detail = 0) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), pose(x, y, z, [0, 0, 0], s));
  }
  torus(radius, tube, x, y, z, r, seg = 14, arc = Math.PI * 2) {
    return this.add(new THREE.TorusGeometry(radius, tube, 5, seg, arc), pose(x, y, z, r));
  }
  /** A flat plate cut to `pts` (x, y) with thickness `d`. */
  plate(pts, d, x, y, z, r) {
    const shape = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return this.add(g, pose(x, y, z, r));
  }
  rod(a, b, r1, r2 = r1, seg = 5) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const m = new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r2, r1, dir.length(), seg), m);
  }
  merged() {
    const pos = this.geos.flatMap((g) => [...g.attributes.position.array]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
}
const part = (finish, bone, pair) => new Part(finish, bone, pair);

/** @type {Record<string, { skeleton: string, colors: Record<string, string>, parts: () => Record<string, Part> }>} */
const KITS = {
  /** A furnace that learned to walk. The arms are the hammer. */
  slag_brute: {
    skeleton: 'enforcer',
    colors: { dark: '#1B1713', plate: '#4A505A', optic: '#FF7A1F' },
    parts: () => {
      const shell = part('plate', 'chest');
      // A leaning boiler hump, higher than the head, with a cut-off chimney on one side.
      shell.wedge(0.82, 0.5, 0.66, 0.78, 0.7, 0, 1.14, -0.02, [0.14, 0, 0]);
      shell.wedge(0.64, 0.34, 0.56, 0.62, 0.62, 0, 1.53, -0.1, [0.2, 0, 0]);
      shell.cyl(0.11, 0.13, 0.36, 0.2, 1.8, -0.22, [-0.16, 0, -0.12], 7);
      shell.cyl(0.08, 0.1, 0.2, -0.16, 1.72, -0.24, [-0.2, 0, 0.1], 7);
      for (const s of [-1, 1]) {
        shell.wedge(0.4, 0.3, 0.52, 0.7, 0.72, s * 0.5, 1.36, 0, [0, 0, -s * 0.3]);
        shell.box(0.06, 0.06, 0.56, s * 0.36, 1.5, 0, [0, 0, -s * 0.3]);
      }
      // Jaw plate in front of a head that is hardly there.
      shell.wedge(0.36, 0.16, 0.2, 0.8, 0.6, 0, 1.33, 0.32, [-0.25, 0, 0]);

      const frame = part('dark', 'hips');
      frame.wedge(0.5, 0.42, 0.44, 1.25, 1.1, 0, 0.72, 0);
      frame.box(0.62, 0.1, 0.5, 0, 0.56, 0);
      for (const i of range(5))
        frame.plate(
          [
            [-0.07, 0],
            [0.07, 0],
            [0.05, -0.3],
            [-0.04, -0.26],
          ],
          0.03,
          (i - 2) * 0.13,
          0.56,
          0.25,
          [-0.1, 0, 0],
        );
      for (const i of range(4))
        frame.plate(
          [
            [-0.08, 0],
            [0.08, 0],
            [0.04, -0.34],
            [-0.06, -0.28],
          ],
          0.03,
          (i - 1.5) * 0.15,
          0.56,
          -0.25,
          [0.1, 0, 0],
        );

      const fist = part('plate', 'lowerarm.l', 'turn');
      fist.cyl(0.13, 0.17, 0.26, 0.58, 1.11, 0, [0, 0, Math.PI / 2], 8);
      fist.box(0.3, 0.4, 0.4, 0.86, 1.09, 0);
      fist.box(0.1, 0.32, 0.46, 0.98, 1.09, 0);
      for (const z of [-0.14, 0, 0.14])
        fist.wedge(0.12, 0.1, 0.1, 0.5, 0.5, 1.07, 1.09, z, [0, 0, -Math.PI / 2]);
      for (const z of [-0.17, 0.17]) fist.rod([0.42, 1.2, z * 0.7], [0.74, 1.24, z], 0.03);

      const arm = part('dark', 'upperarm.l', 'turn');
      arm.cyl(0.11, 0.13, 0.34, 0.36, 1.11, 0, [0, 0, Math.PI / 2], 7);
      arm.ico(0.17, 0.24, 1.13, 0);

      const boot = part('plate', 'lowerleg.l', 'shift');
      boot.wedge(0.26, 0.3, 0.3, 0.86, 0.8, 0.17, 0.27, 0.01);
      boot.wedge(0.32, 0.14, 0.44, 0.84, 0.72, 0.17, 0.07, 0.05);
      boot.box(0.12, 0.2, 0.06, 0.17, 0.33, 0.17, [-0.15, 0, 0]);

      const heat = part('optic', 'chest');
      // Four slots in the furnace door, the crater, and the eye line under the jaw plate.
      for (const i of range(4))
        heat.box(0.38 - i * 0.05, 0.035, 0.05, 0, 1.18 - i * 0.075, 0.335 - i * 0.008);
      heat.cyl(0.085, 0.085, 0.02, 0.222, 1.975, -0.25, [-0.16, 0, -0.12], 7);
      heat.box(0.2, 0.025, 0.04, 0, 1.44, 0.3);
      for (const s of [-1, 1]) heat.box(0.16, 0.025, 0.3, s * 0.52, 1.535, 0, [0, 0, -s * 0.3]);
      return { shell, frame, fist, arm, boot, heat };
    },
  },

  /** Mostly a lens and the coat that hides it. */
  optic_stalker: {
    skeleton: 'runner',
    colors: { dark: '#14121A', plate: '#3C3448', optic: '#FF2E88' },
    parts: () => {
      const cowl = part('plate', 'head');
      // A long narrow hood, pointed behind, open in front.
      cowl.wedge(0.24, 0.34, 0.3, 0.55, 0.8, 0, 1.46, -0.02, [0.12, 0, 0]);
      cowl.add(new THREE.ConeGeometry(0.15, 0.62, 4), pose(0, 1.6, -0.32, [-1.95, 0, 0], [0.8, 1, 0.75]));
      for (const s of [-1, 1])
        cowl.plate(
          [
            [0, 0],
            [0.24, 0.05],
            [0.16, 0.36],
            [0, 0.42],
          ],
          0.02,
          s * 0.115,
          1.26,
          -0.04,
          [0, -Math.PI / 2, s * 0.12],
        );

      const lens = part('optic', 'head');
      lens.cyl(0.072, 0.072, 0.05, 0, 1.45, 0.16, [Math.PI / 2, 0, 0], 10);
      lens.box(0.018, 0.3, 0.03, 0, 1.47, 0.155);

      const mantle = part('dark', 'chest');
      mantle.wedge(0.22, 0.42, 0.2, 1.5, 1.1, 0, 1.0, 0);
      mantle.wedge(0.56, 0.16, 0.3, 0.45, 0.6, 0, 1.24, -0.01);
      // The coat: long torn blades from the shoulders, open at the front, none of them equal.
      const cut = [0.86, 0.68, 0.95, 0.74, 1.02, 0.8, 0.92];
      for (const i of range(7)) {
        const a = Math.PI + ((i - 3) / 3) * 1.95;
        const w = 0.1;
        const l = cut[i];
        mantle.plate(
          [
            [-w * 0.6, 0],
            [w * 0.6, 0],
            [w * 1.25, -l * 0.7],
            [w * (i % 2 ? 0.8 : -0.5), -l],
            [-w * 1.2, -l * 0.78],
          ],
          0.018,
          Math.sin(a) * 0.2,
          1.22,
          Math.cos(a) * 0.13,
          [0, a, 0],
        );
      }

      const blade = part('plate', 'lowerarm.l', 'turn');
      blade.cyl(0.035, 0.05, 0.3, 0.58, 1.11, 0, [0, 0, Math.PI / 2], 6);
      // The blade runs past the hand; a second short one sits under the wrist.
      blade.plate(
        [
          [0, 0.02],
          [0.2, 0.09],
          [0.86, 0],
          [0.24, -0.05],
          [0, -0.03],
        ],
        0.026,
        0.5,
        1.16,
        0,
      );
      blade.plate(
        [
          [0, 0],
          [0.12, 0.02],
          [0.4, -0.06],
          [0.1, -0.06],
        ],
        0.02,
        0.56,
        1.05,
        0,
      );

      const thigh = part('dark', 'upperleg.l', 'shift');
      thigh.wedge(0.1, 0.3, 0.12, 1.3, 1.35, 0.15, 0.43, 0);
      thigh.box(0.05, 0.12, 0.16, 0.15, 0.32, 0.02);

      const shin = part('plate', 'lowerleg.l', 'shift');
      shin.wedge(0.055, 0.28, 0.08, 1.5, 1.4, 0.17, 0.2, -0.01, [-0.12, 0, 0]);
      shin.plate(
        [
          [0, 0],
          [0.12, 0.02],
          [0.05, 0.16],
          [0, 0.12],
        ],
        0.024,
        0.17,
        0.02,
        0.06,
        [0, -Math.PI / 2, 0],
      );
      shin.box(0.06, 0.03, 0.2, 0.17, 0.02, 0.06);
      return { cowl, lens, mantle, blade, thigh, shin };
    },
  },
};

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

async function bindPose(skeleton) {
  const doc = await io.read(path.join(ROOT, 'public', 'assets', 'characters', `${skeleton}.glb`));
  return new Map(
    doc
      .getRoot()
      .listNodes()
      .map((n) => [n.getName(), new THREE.Matrix4().fromArray(n.getWorldMatrix())]),
  );
}

async function forge(id) {
  const kit = KITS[id];
  const bones = await bindPose(kit.skeleton);
  const parts = Object.entries(kit.parts());
  if (parts.length > MAX_PARTS) throw new Error(`${id}: ${parts.length} parts, limit ${MAX_PARTS}`);
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(id).setExtras({ kit: id, skeleton: kit.skeleton, colors: kit.colors });
  const finishes = new Map();
  const box = new THREE.Box3();
  let tris = 0;
  for (const [name, p] of parts) {
    const geo = p.merged();
    if (!finishes.has(p.finish)) {
      const c = new THREE.Color(kit.colors[p.finish]);
      const m = doc.createMaterial(`chassis_${p.finish}`).setBaseColorFactor([c.r, c.g, c.b, 1]);
      m.setRoughnessFactor(p.finish === 'dark' ? 0.48 : 0.28).setMetallicFactor(
        p.finish === 'optic' ? 0.1 : 0.7,
      );
      if (p.finish === 'optic') m.setEmissiveFactor([c.r, c.g, c.b]);
      finishes.set(p.finish, m);
    }
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    // Stored around the bone, so the numbers stay small and the first instance needs no offset.
    const bone = bones.get(p.bone);
    if (!bone) throw new Error(`${id}: no bone ${p.bone}`);
    const toBone = bone.clone().invert();
    geo.applyMatrix4(toBone);
    const attr = (key) =>
      doc.createAccessor().setType('VEC3').setArray(geo.attributes[key].array).setBuffer(buffer);
    const mesh = doc
      .createMesh(name)
      .addPrimitive(
        doc
          .createPrimitive()
          .setAttribute('POSITION', attr('position'))
          .setAttribute('NORMAL', attr('normal'))
          .setMaterial(finishes.get(p.finish)),
      );
    const place = (nodeName, boneName, world) => {
      const local = bones.get(boneName).clone().invert().multiply(world);
      const node = doc.createNode(nodeName).setMesh(mesh).setMatrix(world.toArray());
      node.setExtras({
        bone: boneName,
        finish: p.finish,
        local: local.toArray().map((v) => Number(v.toFixed(5))),
      });
      scene.addChild(node);
      box.union(new THREE.Box3().setFromBufferAttribute(geo.attributes.position.clone().applyMatrix4(world)));
      tris += geo.attributes.position.count / 3;
    };
    if (!p.pair) place(name, p.bone, bone);
    else {
      const across = p.pair === 'turn' ? new THREE.Matrix4().makeRotationY(Math.PI) : pose(-2 * c.x, 0, 0);
      place(`${name}.l`, p.bone, bone);
      place(`${name}.r`, p.bone.replace(/\.l$/, '.r'), across.multiply(bone));
    }
  }
  if (tris > MAX_TRIS) throw new Error(`${id}: ${tris} triangles, limit ${MAX_TRIS}`);
  const file = path.join(OUT, `${id}.glb`);
  await io.write(file, doc);
  const report = execFileSync(CLI, ['validate', file], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (!/No errors found/.test(report)) throw new Error(`${id} is not valid glTF:\n${report}`);
  const s = box.getSize(new THREE.Vector3());
  console.log(
    `${id}  ${parts.length} parts  ${tris} tris  ${(fs.statSync(file).size / 1024).toFixed(0)} KB  T-pose ${s
      .toArray()
      .map((v) => v.toFixed(2))
      .join(' x ')} m, foot ${box.min.y.toFixed(3)}`,
  );
}

fs.mkdirSync(OUT, { recursive: true });
const wanted = process.argv.slice(2);
for (const id of wanted.length ? wanted : Object.keys(KITS)) {
  if (!KITS[id]) throw new Error(`unknown kit: ${id}`);
  await forge(id);
}
