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
 * Enemies that fly have no skeleton. Their parts hang on one node (`bone` is `body`) and each may move
 * around its pivot: `motion` is { type: spin | swing | slide, axis, speed, amplitude }. With t the
 * simulation time and p a phase per enemy, the view draws node * local * M, where M is
 *   spin   a turn about `axis` by speed * t + p
 *   swing  a turn about `axis` by amplitude * sin(speed * t + p)
 *   slide  a move along `axis` by amplitude * sin(speed * t + p)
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
  /** `pair`: turn, shift, or a list of { bone, m } places for a shape written around its own origin. */
  constructor(finish, bone, pair, motion) {
    this.motion = motion;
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

/** A part of a flying enemy, written around `pivot`; `copies` are turns of the finished place. */
const fly = (finish, pivot = [0, 0, 0], motion = undefined, copies = [new THREE.Matrix4()]) =>
  new Part(
    finish,
    'body',
    copies.map((m) => ({ bone: 'body', m: m.clone().multiply(pose(...pivot)) })),
    motion,
  );
/** `n` places around the vertical axis. */
const ring = (n, from = 0) =>
  range(n).map((i) => new THREE.Matrix4().makeRotationY(from + (i / n) * Math.PI * 2));
const spin = (axis, speed) => ({ type: 'spin', axis, speed, amplitude: 0 });
const swing = (axis, speed, amplitude) => ({ type: 'swing', axis, speed, amplitude });
const slide = (axis, speed, amplitude) => ({ type: 'slide', axis, speed, amplitude });

/** One joint shape for both upper arms and both thighs. */
const strut = (r1 = 0.075, r2 = 0.06) =>
  new Part('dark', 'upperarm.l', [
    { bone: 'upperarm.l', m: pose(0.34, 1.11, 0, [0, 0, -Math.PI / 2]) },
    { bone: 'upperarm.r', m: pose(-0.34, 1.11, 0, [0, 0, Math.PI / 2]) },
    { bone: 'upperleg.l', m: pose(0.17, 0.41, 0) },
    { bone: 'upperleg.r', m: pose(-0.17, 0.41, 0) },
  ]).cyl(r1, r2, 0.3, 0, 0, 0, [0, 0, 0], 6);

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

  /** Carries its own crucible on its back and pours over its shoulder. */
  foundry_smelter: {
    skeleton: 'heretic',
    colors: { dark: '#241A14', plate: '#6A5A48', optic: '#FF9A2A' },
    parts: () => {
      const shell = part('plate', 'chest');
      shell.wedge(0.42, 0.4, 0.32, 1.25, 1.1, 0, 1.02, 0);
      shell.cyl(0.4, 0.27, 0.52, 0, 1.52, -0.36, [0.3, 0, 0], 9);
      shell.torus(0.4, 0.035, 0, 1.768, -0.284, [Math.PI / 2 + 0.3, 0, 0], 12);
      for (const s of [-1, 1]) {
        shell.rod([s * 0.4, 1.56, -0.34], [s * 0.3, 1.2, 0.08], 0.045);
        shell.box(0.18, 0.12, 0.3, s * 0.3, 1.2, 0, [0, 0, -s * 0.25]);
      }
      // Welder's mask, bent low under the load.
      shell.wedge(0.24, 0.3, 0.2, 0.8, 0.7, 0, 1.37, 0.15, [0.35, 0, 0]);
      const melt = part('optic', 'chest');
      melt.cyl(0.36, 0.33, 0.03, 0, 1.782, -0.279, [0.3, 0, 0], 9);
      melt.box(0.17, 0.035, 0.03, 0, 1.39, 0.255, [0.35, 0, 0]);
      melt.box(0.05, 0.22, 0.03, 0, 1.0, 0.17);
      const apron = part('dark', 'hips');
      apron.wedge(0.42, 0.34, 0.3, 0.85, 0.9, 0, 0.68, 0);
      apron.plate(
        [
          [-0.2, 0],
          [0.2, 0],
          [0.25, -0.5],
          [-0.25, -0.5],
        ],
        0.03,
        0,
        0.72,
        0.19,
        [-0.12, 0, 0],
      );
      const spout = part('plate', 'lowerarm.l', 'turn');
      spout.cyl(0.07, 0.1, 0.34, 0.6, 1.11, 0, [0, 0, Math.PI / 2], 7);
      spout.cyl(0.13, 0.08, 0.16, 0.84, 1.11, 0, [0, 0, -Math.PI / 2], 8);
      const boot = part('plate', 'lowerleg.l', 'shift');
      boot.wedge(0.17, 0.26, 0.18, 0.85, 0.85, 0.17, 0.22, 0).box(0.2, 0.1, 0.32, 0.17, 0.05, 0.05);
      return { shell, melt, apron, spout, boot, strut: strut(0.085, 0.07) };
    },
  },

  /** Black liquid that stands up in spikes wherever it is looked at. Runs on all fours (hound clips). */
  ferrofluid_hound: {
    skeleton: 'runner',
    clips: 'anim_hound',
    colors: { dark: '#0D1016', plate: '#27303D', optic: '#4F9DFF' },
    parts: () => {
      // Written upright; the clips lay it level, so -z is the back and +y the front.
      const body = part('dark', 'chest');
      body.ico(0.24, 0, 1.05, -0.02, [1.05, 1.15, 0.95], 1);
      body.ico(0.2, 0, 0.66, -0.02, [0.95, 1.3, 0.9], 1);
      const rows = [
        [0.5, 0.2],
        [0.64, 0.3],
        [0.8, 0.38],
        [0.96, 0.44],
        [1.12, 0.36],
        [1.26, 0.24],
      ];
      for (const [y, l] of rows)
        for (const a of [-0.7, 0, 0.7]) {
          const h = a === 0 ? l : l * 0.65;
          body.rod(
            [Math.sin(a) * 0.12, y, -0.1],
            [Math.sin(a) * (0.12 + h), y - 0.14, -0.1 - Math.cos(a) * h],
            0.075,
            0.004,
            5,
          );
        }
      const skull = part('plate', 'head');
      skull.wedge(0.2, 0.46, 0.22, 0.4, 0.5, 0, 1.34, 0.26, [Math.PI / 2, 0, 0]);
      for (const s of [-1, 1]) skull.rod([s * 0.07, 1.42, 0.08], [s * 0.2, 1.62, -0.2], 0.05, 0.004, 4);
      const eyes = part('optic', 'head');
      for (const s of [-1, 1]) eyes.box(0.025, 0.035, 0.2, s * 0.088, 1.385, 0.24, [0, -s * 0.13, 0]);
      const fore = part('plate', 'lowerarm.l', 'turn');
      fore.rod([0.42, 1.11, 0], [0.8, 1.11, 0], 0.065, 0.035, 6);
      for (const z of [-0.05, 0, 0.05]) fore.rod([0.78, 1.11, z * 0.6], [0.88, 1.11, z * 2], 0.03, 0.004, 4);
      const hind = part('plate', 'lowerleg.l', 'shift');
      hind.rod([0.17, 0.32, 0.01], [0.17, 0.13, -0.02], 0.065, 0.035, 6);
      for (const x of [-0.05, 0, 0.05])
        hind.rod([0.17 + x * 0.6, 0.12, -0.02], [0.17 + x * 1.7, 0.015, 0.11], 0.034, 0.008, 4);
      return { body, skull, eyes, fore, hind, strut: strut(0.095, 0.065) };
    },
  },

  /** A street lamp taken off its post and put on a gimbal. */
  sodium_arc_drone: {
    colors: { dark: '#17191E', plate: '#5B616B', optic: '#FFB347' },
    parts: () => {
      const C = [0, 1.3, 0];
      const housing = fly('dark', C);
      housing.cyl(0.13, 0.25, 0.2, 0, 0.16, 0, [0, 0, 0], 8).cyl(0.05, 0.09, 0.16, 0, 0.34, 0, [0, 0, 0], 6);
      housing.cyl(0.16, 0.06, 0.16, 0, -0.24, 0, [0, 0, 0], 8);
      const lamp = fly('optic', C);
      lamp.cyl(0.1, 0.1, 0.24, 0, -0.05, 0, [0, 0, 0], 8).cyl(0.02, 0.02, 0.2, 0, -0.42, 0, [0, 0, 0], 5);
      const outer = fly('plate', C, spin([0, 1, 0], 1.6)).torus(0.48, 0.032, 0, 0, 0, [0.5, 0, 0], 20);
      outer.box(0.1, 0.1, 0.12, 0, 0.42, 0.23).box(0.1, 0.1, 0.12, 0, -0.42, -0.23);
      const inner = fly('plate', C, spin([1, 0, 0], -2.3)).torus(0.36, 0.024, 0, 0, 0, [0, 0, 0], 16);
      const vane = fly('dark', [0, 1.46, 0.2], swing([1, 0, 0], 2.1, 0.22), ring(3));
      vane.plate(
        [
          [-0.07, 0],
          [0.07, 0],
          [0.12, 0.34],
          [-0.02, 0.4],
        ],
        0.02,
        0,
        0,
        0,
        [1.2, 0, 0],
      );
      return { housing, lamp, outer, inner, vane };
    },
  },

  /** A front plate that returns fire, with very little behind it. */
  refractive_sentinel: {
    skeleton: 'heretic',
    colors: { dark: '#16222A', plate: '#8FA6AE', optic: '#18E0D0' },
    parts: () => {
      const shell = part('plate', 'chest');
      shell.cyl(0.3, 0.12, 0.56, 0, 1.08, -0.04, [0, Math.PI / 6, 0], 3);
      // Five upright lens strips on a curved rail, none of them level with the next.
      for (const i of range(5)) {
        const a = (i - 2) * 0.36;
        const h = [0.8, 1.06, 1.24, 0.98, 0.72][i];
        shell.wedge(
          0.15,
          h,
          0.045,
          0.8,
          1,
          Math.sin(a) * 0.52,
          1.14 + (i % 2) * 0.05,
          Math.cos(a) * 0.52 - 0.1,
          [0, a, 0],
        );
      }
      shell.rod([0, 1.16, 0.05], [0, 1.16, 0.4], 0.05);
      // The head is a projector: a short block with a barrel.
      shell
        .box(0.2, 0.18, 0.28, 0, 1.52, -0.04)
        .cyl(0.075, 0.09, 0.12, 0, 1.52, 0.15, [Math.PI / 2, 0, 0], 8);
      const edge = part('optic', 'chest');
      for (const i of range(4)) {
        const a = (i - 1.5) * 0.36;
        edge.box(
          0.018,
          0.74 - Math.abs(i - 1.5) * 0.12,
          0.018,
          Math.sin(a) * 0.52,
          1.16,
          Math.cos(a) * 0.52 - 0.1,
          [0, a, 0],
        );
      }
      edge.cyl(0.06, 0.06, 0.02, 0, 1.52, 0.215, [Math.PI / 2, 0, 0], 8);
      const skirt = part('dark', 'hips');
      skirt.cyl(0.13, 0.3, 0.52, 0, 0.58, -0.04, [0, Math.PI / 6, 0], 3);
      const rod = part('plate', 'lowerarm.l', 'turn');
      rod.cyl(0.05, 0.07, 0.3, 0.58, 1.11, 0, [0, 0, Math.PI / 2], 3);
      rod.add(new THREE.OctahedronGeometry(0.09), pose(0.82, 1.11, 0, [0, 0, 0], [1.8, 1, 1]));
      const boot = part('plate', 'lowerleg.l', 'shift');
      boot
        .wedge(0.08, 0.28, 0.1, 1.5, 1.4, 0.17, 0.18, 0)
        .wedge(0.12, 0.05, 0.28, 0.6, 0.6, 0.17, 0.025, 0.05);
      return { shell, edge, skirt, rod, boot, strut: strut(0.06, 0.05) };
    },
  },

  /** One bolt in, three bolts out. */
  prism_caster: {
    colors: { dark: '#1A1626', plate: '#A79BD6', optic: '#7A3CFF' },
    parts: () => {
      const C = [0, 1.35, 0];
      const prism = fly('plate', C, spin([0, 1, 0], 0.9)).add(
        new THREE.OctahedronGeometry(0.3),
        pose(0, 0, 0, [0, 0, 0], [0.75, 1.7, 0.75]),
      );
      const cage = fly('dark', C);
      for (const i of range(3)) {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
        cage.rod([0, 0.62, 0], [Math.sin(a) * 0.34, 0.12, Math.cos(a) * 0.34], 0.025, 0.025, 4);
        cage.rod([Math.sin(a) * 0.34, 0.12, Math.cos(a) * 0.34], [0, -0.62, 0], 0.025, 0.015, 4);
      }
      const eye = fly('optic', C).torus(0.35, 0.014, 0, 0.12, 0, [Math.PI / 2, 0, 0], 3);
      eye.cyl(0.06, 0.06, 0.03, 0, 0.12, 0.22, [Math.PI / 2, 0, 0], 3);
      const splinter = fly('plate', C, spin([0, 1, 0], -1.5), ring(3));
      splinter.add(new THREE.OctahedronGeometry(0.1), pose(0, -0.05, 0.56, [0.3, 0, 0.2], [0.6, 1.9, 0.6]));
      const ray = fly('optic', C, spin([0, 1, 0], -1.5), ring(3)).rod(
        [0, -0.05, 0.48],
        [0, 0.06, 0.24],
        0.008,
        0.008,
        3,
      );
      return { prism, cage, eye, splinter, ray };
    },
  },

  /** Brings the wall with it: one panel behind, one on each arm. */
  monolith_warden: {
    skeleton: 'enforcer',
    colors: { dark: '#1C1E24', plate: '#B9BEC8', optic: '#D926FF' },
    parts: () => {
      const slab = part('plate', 'chest');
      slab.box(0.86, 1.42, 0.12, 0, 1.36, -0.3, [0.05, 0, 0]);
      slab.wedge(0.56, 0.5, 0.42, 1.25, 1, 0, 1.06, 0).box(0.5, 0.1, 0.34, 0, 1.36, 0);
      slab.box(0.18, 0.2, 0.2, 0, 1.48, 0.06);
      const seam = part('optic', 'chest');
      seam
        .box(0.02, 1.3, 0.02, 0, 1.36, -0.225, [0.05, 0, 0])
        .box(0.02, 1.3, 0.02, 0, 1.36, -0.375, [0.05, 0, 0]);
      seam.box(0.14, 0.022, 0.02, 0, 1.5, 0.165).box(0.8, 0.02, 0.14, 0, 2.075, -0.265, [0.05, 0, 0]);
      const wing = part('plate', 'lowerarm.l', 'turn');
      // The arm panel hangs across the forearm, taller than it is long.
      wing.box(0.46, 0.86, 0.07, 0.72, 1.06, 0).box(0.3, 0.16, 0.2, 0.6, 1.11, 0);
      for (const y of [0.78, 1.34]) wing.box(0.5, 0.05, 0.12, 0.72, y, 0);
      const base = part('dark', 'hips');
      base
        .wedge(0.44, 0.36, 0.36, 1.2, 1.1, 0, 0.7, 0)
        .box(0.56, 0.3, 0.07, 0, 0.5, 0.2)
        .box(0.56, 0.3, 0.07, 0, 0.5, -0.2);
      const boot = part('plate', 'lowerleg.l', 'shift');
      boot.box(0.25, 0.3, 0.28, 0.17, 0.2, 0).box(0.29, 0.1, 0.42, 0.17, 0.05, 0.04);
      return { slab, seam, wing, base, boot, strut: strut(0.11, 0.09) };
    },
  },

  /** A pair of dividers that draws the line before it fires along it. */
  drafting_drone: {
    colors: { dark: '#23262C', plate: '#C9CDD4', optic: '#3FA7FF' },
    parts: () => {
      const hinge = fly('dark', [0, 1.72, 0]);
      hinge
        .cyl(0.11, 0.11, 0.16, 0, 0, 0, [Math.PI / 2, 0, 0], 10)
        .cyl(0.03, 0.045, 0.2, 0, 0.18, 0, [0, 0, 0], 6);
      hinge.box(0.5, 0.03, 0.03, 0, -0.42, 0);
      const leg = fly('plate', [0, 1.72, 0], swing([0, 0, 1], 1.4, 0.1), ring(2));
      leg
        .rod([0.03, -0.04, 0.03], [0.34, -0.86, 0.03], 0.05, 0.03, 4)
        .rod([0.34, -0.86, 0.03], [0.39, -1.02, 0.03], 0.016, 0.003, 4);
      leg.box(0.09, 0.12, 0.09, 0.2, -0.5, 0.03, [0, 0, 0.36]);
      const eye = fly('optic', [0, 1.72, 0]);
      eye.cyl(0.055, 0.055, 0.18, 0, 0, 0, [Math.PI / 2, 0, 0], 10).box(0.44, 0.012, 0.035, 0, -0.42, 0);
      const arc = fly('plate', [0, 1.3, 0], swing([0, 1, 0], 0.7, 0.5));
      arc.torus(0.44, 0.022, 0, 0, 0, [Math.PI / 2, 0, 0], 18);
      for (const i of range(12)) {
        const a = (i / 12) * Math.PI * 2;
        arc.box(0.012, 0.03, i % 3 ? 0.06 : 0.12, Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4, [0, a, 0]);
      }
      const rotor = fly('dark', [0, 1.98, 0], spin([0, 1, 0], 9));
      rotor.plate(
        [
          [-0.36, -0.03],
          [0.36, 0.01],
          [0.36, 0.04],
          [-0.36, 0.03],
        ],
        0.012,
        0,
        0,
        0,
        [Math.PI / 2, 0, 0],
      );
      return { hinge, leg, eye, arc, rotor };
    },
  },

  /** A vault door that closes on people. */
  cryo_lock_warden: {
    skeleton: 'enforcer',
    colors: { dark: '#1E2733', plate: '#7F95AD', optic: '#A9DCFF' },
    parts: () => {
      const shell = part('plate', 'chest');
      shell
        .cyl(0.42, 0.42, 0.42, 0, 1.16, 0, [Math.PI / 2, 0, 0], 12)
        .torus(0.4, 0.06, 0, 1.16, 0.22, [0, 0, 0], 12);
      for (const s of [-1, 1]) {
        shell.cyl(0.13, 0.13, 0.62, s * 0.3, 1.5, -0.26, [0.15, 0, 0], 7);
        shell.wedge(0.26, 0.26, 0.42, 0.7, 0.7, s * 0.5, 1.32, 0, [0, 0, -s * 0.35]);
      }
      shell.wedge(0.22, 0.2, 0.24, 0.8, 0.8, 0, 1.64, 0.08);
      const lock = part('optic', 'chest');
      for (const i of range(3)) lock.box(0.6, 0.035, 0.03, 0, 1.16, 0.235, [0, 0, (i / 3) * Math.PI]);
      lock
        .cyl(0.09, 0.09, 0.07, 0, 1.16, 0.24, [Math.PI / 2, 0, 0], 6)
        .box(0.15, 0.025, 0.02, 0, 1.64, 0.205);
      for (const s of [-1, 1]) lock.cyl(0.1, 0.1, 0.02, s * 0.3, 1.812, -0.213, [0.15, 0, 0], 7);
      const clamp = part('plate', 'lowerarm.l', 'turn');
      clamp.cyl(0.14, 0.14, 0.28, 0.6, 1.11, 0, [0, 0, Math.PI / 2], 7);
      for (const y of [-1, 1])
        clamp
          .box(0.34, 0.1, 0.3, 0.9, 1.11 + y * 0.15, 0, [0, 0, -y * 0.16])
          .box(0.08, 0.16, 0.28, 1.05, 1.11 + y * 0.09, 0);
      const base = part('dark', 'hips');
      base
        .cyl(0.3, 0.26, 0.34, 0, 0.66, 0, [0, 0, 0], 8)
        .torus(0.29, 0.04, 0, 0.6, 0, [Math.PI / 2, 0, 0], 10);
      const boot = part('plate', 'lowerleg.l', 'shift');
      boot.cyl(0.13, 0.17, 0.28, 0.17, 0.22, 0, [0, 0, 0], 7).box(0.3, 0.1, 0.42, 0.17, 0.05, 0.04);
      return { shell, lock, clamp, base, boot, strut: strut(0.11, 0.09) };
    },
  },

  /** A drawing that got up. From the side there is almost nothing there. */
  vellum_phantom: {
    skeleton: 'runner',
    colors: { dark: '#5D6673', plate: '#DDDDD6', optic: '#2F6BFF' },
    parts: () => {
      const fold = part('plate', 'head');
      // A folded sheet for a head, creased down the middle.
      for (const s of [-1, 1])
        fold.plate(
          s === 1
            ? [
                [0, 0.3],
                [0, -0.16],
                [0.17, 0.02],
                [0.13, 0.36],
              ]
            : [
                [0, 0.3],
                [-0.13, 0.36],
                [-0.17, 0.02],
                [0, -0.16],
              ],
          0.012,
          0,
          1.42,
          0.12,
          [0, s * 0.75, 0],
        );
      const line = part('optic', 'head');
      line.rod([0, 1.72, 0.125], [0, 1.27, 0.125], 0.009, 0.009, 3);
      for (const s of [-1, 1]) line.box(0.1, 0.014, 0.014, s * 0.055, 1.47, 0.085, [0, s * 0.75, 0]);
      const sheets = part('plate', 'chest');
      const edges = [
        [0.3, 0.95, -0.5],
        [0.34, 1.12, 0.6],
        [0.26, 0.8, 1.7],
        [0.36, 1.05, 2.7],
        [0.3, 0.9, 3.8],
        [0.28, 1.0, 4.8],
      ];
      for (const [w, l, a] of edges) {
        sheets.plate(
          [
            [-w * 0.35, 0],
            [w * 0.35, 0.03],
            [w, -l * 0.55],
            [w * 0.3, -l],
            [-w * 0.75, -l * 0.8],
          ],
          0.01,
          Math.sin(a) * 0.12,
          1.22,
          Math.cos(a) * 0.09,
          [0, a, 0],
        );
      }
      sheets.plate(
        [
          [-0.34, 0],
          [0, 0.08],
          [0.34, 0],
          [0.12, -0.16],
          [-0.12, -0.16],
        ],
        0.012,
        0,
        1.22,
        0,
        [-1.35, 0, 0],
      );
      const blade = part('plate', 'lowerarm.l', 'turn');
      // Paper folded into points: two crossed triangles.
      blade.plate(
        [
          [0, 0.05],
          [0.72, 0],
          [0, -0.05],
        ],
        0.01,
        0.42,
        1.11,
        0,
      );
      blade.plate(
        [
          [0, 0.07],
          [0.44, 0],
          [0, -0.07],
        ],
        0.01,
        0.42,
        1.11,
        0,
        [Math.PI / 2, 0, 0],
      );
      const shin = part('dark', 'lowerleg.l', 'shift');
      shin.rod([0.17, 0.3, 0.01], [0.17, 0.02, 0.04], 0.04, 0.008, 4);
      return { fold, line, sheets, blade, shin, strut: strut(0.045, 0.035) };
    },
  },

  /** An open ledger that counts you. */
  monochrome_auditor: {
    colors: { dark: '#0F1115', plate: '#D6D6D2', optic: '#FF2442' },
    parts: () => {
      const spine = fly('dark', [0, 1.4, 0]);
      spine.box(0.1, 0.86, 0.12, 0, 0, -0.06).cyl(0.16, 0.16, 0.08, 0, 0.56, 0, [Math.PI / 2, 0, 0], 10);
      for (const i of range(3))
        spine.plate(
          [
            [-0.035, 0],
            [0.035, 0],
            [0.035, -0.4 - i * 0.12],
            [0, -0.35 - i * 0.12],
            [-0.035, -0.4 - i * 0.12],
          ],
          0.01,
          (i - 1) * 0.09,
          -0.4,
          -0.06,
        );
      const cover = fly('dark', [0, 1.4, 0], swing([0, 1, 0], 0.9, 0.14), ring(2));
      // Turned half round the spine, so front and back must look alike.
      cover.box(0.56, 0.8, 0.03, 0.33, 0, 0);
      const pages = fly('plate', [0, 1.4, 0], swing([0, 1, 0], 0.9, 0.14), ring(2));
      pages.box(0.5, 0.72, 0.09, 0.32, 0, 0);
      const eye = fly('optic', [0, 1.4, 0]).cyl(0.09, 0.09, 0.1, 0, 0.56, 0, [Math.PI / 2, 0, 0], 10);
      const lines = fly('optic', [0, 1.4, 0], swing([0, 1, 0], 0.9, 0.14), ring(2));
      for (const i of range(4)) lines.box(0.34 - (i % 2) * 0.08, 0.014, 0.1, 0.32, 0.2 - i * 0.12, 0);
      const sheet = fly('plate', [0, 1.3, 0], spin([0, 1, 0], 0.8), ring(3));
      sheet.plate(
        [
          [-0.1, 0.15],
          [0.1, 0.12],
          [0.11, -0.15],
          [-0.08, -0.13],
        ],
        0.008,
        0,
        0,
        0.78,
        [0.25, 0.3, 0.15],
      );
      spine.box(0.2, 0.07, 0.14, 0, -0.54, 0.34).cyl(0.03, 0.05, 0.2, 0, -0.41, 0.34, [0, 0, 0], 6);
      return { spine, cover, pages, eye, lines, sheet };
    },
  },

  /** A nerve cell looking for somebody to belong to. */
  synaptic_weaver: {
    colors: { dark: '#1D1430', plate: '#5A4A86', optic: '#B06BFF' },
    parts: () => {
      const C = [0, 1.4, 0];
      const soma = fly('dark', C).ico(0.24, 0, 0, 0, [1, 1.15, 1], 1);
      for (const [x, y, z] of [
        [0.18, 0.18, 0.05],
        [-0.16, 0.12, 0.14],
        [0.05, -0.2, -0.17],
        [-0.08, 0.2, -0.16],
      ])
        soma.ico(0.1, x, y, z);
      const nucleus = fly('optic', C, slide([0, 1, 0], 2.6, 0.02));
      nucleus.ico(0.1, 0, 0.04, 0.2).torus(0.2, 0.012, 0, 0.04, 0.17, [0, 0, 0], 12);
      const filament = fly('plate', C, swing([1, 0, 0], 1.3, 0.16), ring(6, 0.3));
      const path1 = [
        [0, 0.05, 0.18],
        [0, 0.26, 0.42],
        [0, 0.12, 0.7],
        [0, -0.2, 0.84],
      ];
      for (const i of range(3)) filament.rod(path1[i], path1[i + 1], 0.045 - i * 0.012, 0.033 - i * 0.012, 4);
      filament
        .rod(path1[1], [0.16, 0.42, 0.52], 0.02, 0.004, 3)
        .rod(path1[2], [-0.14, 0.16, 0.86], 0.016, 0.004, 3);
      const tips = fly('optic', C, swing([1, 0, 0], 1.3, 0.16), ring(6, 0.3)).ico(0.045, 0, -0.22, 0.85);
      const axon = fly('plate', [0, 1.2, 0], swing([1, 0, 0], 0.8, 0.12));
      const down = [
        [0, 0, 0],
        [0.05, -0.3, -0.05],
        [-0.04, -0.58, 0.02],
        [0.02, -0.86, -0.04],
      ];
      for (const i of range(3))
        axon
          .rod(down[i], down[i + 1], 0.06 - i * 0.016, 0.044 - i * 0.016, 5)
          .ico(0.062 - i * 0.012, ...down[i + 1]);
      return { soma, nucleus, filament, tips, axon };
    },
  },

  /** Three rings that agree on where you will be. */
  astrolabe_arbiter: {
    colors: { dark: '#152024', plate: '#7C8B93', optic: '#18E0D0' },
    parts: () => {
      const C = [0, 1.45, 0];
      const outer = fly('plate', C, spin([0, 1, 0], 0.5)).torus(0.66, 0.04, 0, 0, 0, [0, 0, 0], 24);
      for (const i of range(8)) {
        const a = (i / 8) * Math.PI * 2;
        outer.box(0.035, 0.11, 0.06, Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0, [0, 0, -a]);
      }
      const middle = fly('plate', C, spin([1, 0, 0], 0.85)).torus(
        0.52,
        0.03,
        0,
        0,
        0,
        [Math.PI / 2, 0, 0],
        20,
      );
      const inner = fly('dark', C, spin([0, 0, 1], -1.3)).torus(
        0.38,
        0.026,
        0,
        0,
        0,
        [0, Math.PI / 2, 0],
        16,
      );
      const star = fly('optic', C, spin([0, 1, 0], 2));
      star
        .add(new THREE.OctahedronGeometry(0.17))
        .add(new THREE.OctahedronGeometry(0.1), pose(0, 0, 0, [0, 0, 0], [2.4, 0.35, 0.35]));
      const pointer = fly('dark', C, swing([0, 1, 0], 0.6, 0.6));
      pointer.plate(
        [
          [-0.05, -0.12],
          [0.05, -0.12],
          [0.03, 0.62],
          [0, 0.78],
          [-0.03, 0.62],
        ],
        0.02,
        0,
        0,
        0,
        [Math.PI / 2, 0, 0],
      );
      const plumb = fly('plate', [0, 0.79, 0], swing([1, 0, 0], 1.1, 0.14));
      plumb.rod([0, 0, 0], [0, -0.22, 0], 0.012, 0.012, 4).cyl(0.075, 0.002, 0.2, 0, -0.32, 0, [0, 0, 0], 6);
      return { outer, middle, inner, star, pointer, plumb };
    },
  },

  /** A hound with pieces missing. The pieces come along anyway. Runs on all fours (hound clips). */
  void_fracture_hound: {
    skeleton: 'runner',
    clips: 'anim_hound',
    colors: { dark: '#191320', plate: '#4B3E58', optic: '#FF2E88' },
    parts: () => {
      const slabs = part('plate', 'chest');
      // Broken ribs of armour with gaps between them; -z is the back once it runs.
      const cuts = [
        [0.46, 0.3, 0.2, 0.2],
        [0.64, 0.38, 0.24, -0.25],
        [0.84, 0.46, 0.3, 0.15],
        [1.05, 0.5, 0.32, -0.12],
        [1.24, 0.34, 0.22, 0.2],
      ];
      for (const [y, w, d, r] of cuts) slabs.wedge(w, 0.13, d, 0.7, 0.75, 0, y, -0.05, [0.12, 0, r]);
      slabs.wedge(0.1, 0.4, 0.08, 0.2, 0.4, 0.14, 0.98, -0.32, [-0.7, 0, -0.35]);
      slabs.wedge(0.08, 0.28, 0.07, 0.2, 0.4, -0.12, 0.76, -0.27, [-0.8, 0, 0.3]);
      slabs.wedge(0.07, 0.34, 0.06, 0.3, 0.3, 0.02, 0.24, -0.12, [Math.PI + 0.35, 0, 0]);
      const crack = part('optic', 'chest');
      for (const [y, w] of [
        [0.55, 0.2],
        [0.74, 0.26],
        [0.945, 0.32],
        [1.145, 0.26],
      ])
        crack.box(w, 0.045, 0.14, 0, y, -0.05, [0, 0, y > 0.8 ? 0.1 : -0.1]);
      const skull = part('plate', 'head');
      // The jaw hangs beside where it should be.
      skull.wedge(0.2, 0.4, 0.13, 0.5, 0.6, 0, 1.4, 0.24, [Math.PI / 2, 0, 0]);
      skull.wedge(0.14, 0.34, 0.06, 0.5, 0.6, 0.05, 1.25, 0.24, [Math.PI / 2 + 0.25, 0, 0.12]);
      skull.wedge(0.07, 0.26, 0.05, 0.2, 0.5, -0.09, 1.52, 0.02, [-0.8, 0, 0.3]);
      const fore = part('plate', 'lowerarm.l', 'turn');
      fore.wedge(0.12, 0.2, 0.13, 0.7, 0.7, 0.53, 1.11, 0, [0, 0, -Math.PI / 2]);
      fore.wedge(0.1, 0.2, 0.1, 0.35, 0.35, 0.76, 1.11, 0, [0, 0, -Math.PI / 2]);
      const hind = part('plate', 'lowerleg.l', 'shift');
      hind
        .wedge(0.09, 0.15, 0.1, 1.4, 1.4, 0.17, 0.24, 0)
        .wedge(0.13, 0.12, 0.2, 0.5, 0.45, 0.17, 0.06, 0.02);
      return { slabs, crack, skull, fore, hind, strut: strut(0.095, 0.06) };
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
  const bones = kit.skeleton ? await bindPose(kit.skeleton) : new Map([['body', new THREE.Matrix4()]]);
  const parts = Object.entries(kit.parts());
  if (parts.length > MAX_PARTS) throw new Error(`${id}: ${parts.length} parts, limit ${MAX_PARTS}`);
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc
    .createScene(id)
    .setExtras({ kit: id, skeleton: kit.skeleton ?? null, clips: kit.clips ?? null, colors: kit.colors });
  // The viewer uses vertex colours. In game the finish and tint come from the part metadata.
  const material = doc.createMaterial('chassis').setMetallicFactor(0.7).setRoughnessFactor(0.4);
  const box = new THREE.Box3();
  let tris = 0;
  for (const [name, p] of parts) {
    const geo = p.merged();
    const tint = new THREE.Color(kit.colors[p.finish]);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    // Stored around the bone, so the numbers stay small and the first instance needs no offset.
    const bone = bones.get(p.bone);
    if (!bone) throw new Error(`${id}: no bone ${p.bone}`);
    const listed = Array.isArray(p.pair);
    if (!listed) geo.applyMatrix4(bone.clone().invert());
    const attr = (key) =>
      doc.createAccessor().setType('VEC3').setArray(geo.attributes[key].array).setBuffer(buffer);
    const mesh = doc
      .createMesh(name)
      .addPrimitive(
        doc
          .createPrimitive()
          .setAttribute('POSITION', attr('position'))
          .setAttribute('NORMAL', attr('normal'))
          .setAttribute('COLOR_0', attr('color'))
          .setMaterial(material),
      );
    const place = (nodeName, boneName, world) => {
      const local = bones.get(boneName).clone().invert().multiply(world);
      const node = doc.createNode(nodeName).setMesh(mesh).setMatrix(world.toArray());
      node.setExtras({
        bone: boneName,
        finish: p.finish,
        local: local.toArray().map((v) => Number(v.toFixed(5))),
        ...(p.motion ? { motion: p.motion } : {}),
      });
      scene.addChild(node);
      box.union(new THREE.Box3().setFromBufferAttribute(geo.attributes.position.clone().applyMatrix4(world)));
      tris += geo.attributes.position.count / 3;
    };
    if (listed)
      for (const [i, at] of p.pair.entries())
        place(p.pair.length > 1 ? `${name}.${i + 1}` : name, at.bone, at.m);
    else if (!p.pair) place(name, p.bone, bone);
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
