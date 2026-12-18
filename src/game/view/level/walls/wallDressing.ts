/**
 * Wall dressing: the clutter bolted to the playfield side of the walls, merged into one mesh
 * drawn with the kit material. Down pipes with brackets and a kicked-out shoe, conduit runs
 * with junction boxes, louvred vents, breaker boxes with status LEDs, outdoor AC units and
 * caged wall lamps. Chosen per face run from the level seed; nothing on the set backs.
 */
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level/schema';
import { DETAIL, FX, PartKit } from '../kit/partKit';
import { C } from '../props/propBuilders';
import { seedOf, viewRng } from '../rng';
import { DRESSING } from '../tuning';
import type { FaceRun } from './wallGeometry';

const metal = { roughness: 0.5, metalness: 0.75 };
const rusty = { roughness: 0.8, metalness: 0.45, detail: DETAIL.RUST };
const plastic = { roughness: 0.55, detail: DETAIL.PLASTIC };

/** Yaw that turns local +z onto the face normal. */
const YAW = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];
/** Face normal per direction (x, z). */
const NORMAL: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export function buildWallDressing(
  level: Level,
  runs: readonly FaceRun[],
  detail: boolean,
): THREE.BufferGeometry | null {
  const k = new PartKit();
  const seg = detail ? 8 : 6;
  let items = 0;
  runs.forEach((run, ri) => {
    if (run.back) return;
    const len = run.b - run.a;
    if (len < DRESSING.minRun) return;
    const rng = viewRng(seedOf(level.seed, ri, run.plane, run.a));
    const [nx, nz] = NORMAL[run.dir] ?? [0, 1];
    const yaw = YAW[run.dir] ?? 0;
    // World point at distance `s` along the run, `off` out from the face.
    const at = (s: number, off: number): [number, number] => {
      const along = run.a + s;
      return run.dir === 0 || run.dir === 2 ? [along, run.plane + nz * off] : [run.plane + nx * off, along];
    };
    // Unit vector along the run.
    const ax = run.dir === 0 || run.dir === 2 ? 1 : 0;
    const az = 1 - ax;
    const h = run.height;
    let s = 0.6 + rng() * DRESSING.gap;
    while (s < len - 0.6) {
      const roll = rng();
      if (roll < DRESSING.pipe) {
        // Down pipe: brackets every metre, shoe kicked out at the bottom.
        const [x, z] = at(s, 0.1);
        k.rod([x, 0.22, z], [x, h - 0.05, z], 0.055, rng() < 0.5 ? C.darkSteel : C.rust, rusty, seg);
        for (let y = 0.6; y < h - 0.2; y += 1.0)
          k.box(0.16, 0.05, 0.14, x - nx * 0.03, y, z - nz * 0.03, C.darkSteel, {
            ...metal,
            rot: [0, yaw, 0],
          });
        k.rod([x, 0.24, z], [x + nx * 0.22, 0.06, z + nz * 0.22], 0.055, C.darkSteel, rusty, seg);
        s += 0.9;
      } else if (roll < DRESSING.pipe + DRESSING.conduit && h > 2.4) {
        // Conduit run: two or three thin pipes with a junction box and its LED.
        const span = Math.min(len - s - 0.3, 1.6 + rng() * 2.6);
        if (span > 0.8) {
          const lanes = rng() < 0.5 ? 2 : 3;
          const y0 = Math.min(h - 0.35, 2.0 + rng() * 0.4);
          for (let i = 0; i < lanes; i++) {
            const [x1, z1] = at(s, 0.05 + i * 0.012);
            const [x2, z2] = at(s + span, 0.05 + i * 0.012);
            k.rod(
              [x1, y0 + i * 0.07, z1],
              [x2, y0 + i * 0.07, z2],
              0.022,
              i === 0 ? C.hazardYellow : C.darkSteel,
              metal,
              5,
            );
          }
          const [bx, bz] = at(s + span * (0.3 + rng() * 0.4), 0.08);
          k.box(0.26, 0.32, 0.1, bx, y0 - 0.12, bz, C.steel, { ...metal, rot: [0, yaw, 0] });
          const led = rng() < 0.7 ? C.cyan : C.red;
          k.box(0.03, 0.03, 0.02, bx + nx * 0.06 + ax * 0.08, y0 + 0.12, bz + nz * 0.06 + az * 0.08, led, {
            emissive: 3.5,
            fx: rng() < 0.5 ? FX.BLINK : FX.NONE,
          });
          s += span + 0.4;
        } else s += 0.5;
      } else if (roll < DRESSING.pipe + DRESSING.conduit + DRESSING.vent) {
        // Louvred vent.
        const [x, z] = at(s, 0.06);
        const y = 0.5 + rng() * 1.4;
        k.box(0.72, 0.48, 0.1, x, y, z, C.darkSteel, { ...metal, rot: [0, yaw, 0] });
        for (let i = 0; i < 5; i++)
          k.box(0.64, 0.025, 0.06, x + nx * 0.05, y + 0.06 + i * 0.08, z + nz * 0.05, C.steel, {
            ...metal,
            rot: [0, yaw, 0],
          });
        s += 1.0;
      } else if (roll < DRESSING.pipe + DRESSING.conduit + DRESSING.vent + DRESSING.breaker) {
        // Breaker box with a hazard label and two LEDs.
        const [x, z] = at(s, 0.08);
        k.box(0.42, 0.6, 0.16, x, 1.05, z, C.olive, { ...rusty, rot: [0, yaw, 0] });
        k.box(0.16, 0.06, 0.01, x + nx * 0.085, 1.5, z + nz * 0.085, C.hazardYellow, {
          roughness: 0.6,
          rot: [0, yaw, 0],
        });
        k.box(0.03, 0.03, 0.02, x + nx * 0.09 + ax * 0.12, 1.55, z + nz * 0.09 + az * 0.12, C.red, {
          emissive: 4,
          fx: FX.BLINK,
        });
        k.box(0.03, 0.03, 0.02, x + nx * 0.09 + ax * 0.06, 1.55, z + nz * 0.09 + az * 0.06, C.cyan, {
          emissive: 3,
        });
        // Cable dropping to the floor.
        k.rod(
          [x - ax * 0.12, 1.05, z - az * 0.12],
          [x - ax * 0.16 + nx * 0.08, 0.02, z - az * 0.16 + nz * 0.08],
          0.015,
          C.rubber,
          { roughness: 0.5 },
          4,
        );
        s += 0.9;
      } else if (
        roll < DRESSING.pipe + DRESSING.conduit + DRESSING.vent + DRESSING.breaker + DRESSING.ac &&
        h > 2.6
      ) {
        // Outdoor AC unit on brackets, fan grille facing out.
        const [x, z] = at(s, 0.2);
        const y = h - 0.9;
        k.box(0.8, 0.56, 0.36, x, y, z, C.cream, { ...plastic, rot: [0, yaw, 0] });
        k.add(
          new THREE.TorusGeometry(0.17, 0.014, 4, 12),
          x + nx * 0.19 - ax * 0.12,
          y + 0.28,
          z + nz * 0.19 - az * 0.12,
          C.darkSteel,
          {
            ...metal,
            rot: [0, yaw, 0],
          },
        );
        k.add(
          new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8),
          x + nx * 0.19 - ax * 0.12,
          y + 0.28,
          z + nz * 0.19 - az * 0.12,
          C.darkSteel,
          {
            ...metal,
            rot: [Math.PI / 2, yaw, 0],
          },
        );
        for (const o of [-0.3, 0.3]) {
          const [bx, bz] = at(s + o, 0.12);
          k.box(0.04, 0.04, 0.26, bx, y - 0.04, bz, C.darkSteel, { ...metal, rot: [0, yaw, 0] });
        }
        s += 1.2;
      } else if (rng() < DRESSING.lamp) {
        // Caged wall lamp, warm or cold.
        const [x, z] = at(s, 0.09);
        const y = Math.min(h - 0.4, 2.2);
        const warm = rng() < 0.6;
        k.box(0.18, 0.12, 0.1, x, y + 0.14, z, C.darkSteel, { ...metal, rot: [0, yaw, 0] });
        k.box(0.14, 0.14, 0.1, x + nx * 0.03, y, z + nz * 0.03, warm ? C.amber : 0xbfe8ff, { emissive: 3.2 });
        k.box(0.18, 0.02, 0.14, x + nx * 0.03, y - 0.02, z + nz * 0.03, C.darkSteel, metal);
        s += 0.8;
      } else s += 0.4;
      items++;
      s += DRESSING.gap * (0.5 + rng());
    }
  });
  if (items === 0) return null;
  return k.build();
}
