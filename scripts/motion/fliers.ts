/** Takes of the named bodies that fly: parts from the file, moved as drones.ts and actorSync.ts do it. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { type KitPart, type Motion, moved } from '../../src/game/view/actors/kits/motion';
import { WRECK, Wreck } from '../../src/game/view/actors/reactions/deaths/wreck';
import { feelOf } from '../../src/game/view/actors/reactions/feel';
import { Floating } from '../../src/game/view/actors/reactions/floating';
import { type DroneTilt, flierStance } from '../../src/game/view/actors/stance/droneStance';
import { FLIERS, type Flier } from '../../src/game/view/actors/stance/fliers';
import { tempoOf } from '../../src/game/view/actors/stance/tempo';
import { ENEMY_STATS } from '../../src/sim/tuning';
import { rigid } from './raster';
import type { Take } from './takes';

type Id = keyof typeof FLIERS;
type State = 'chase' | 'windup' | 'strike' | 'recover';
interface Act {
  readonly state: State;
  readonly steps: number;
  readonly goes?: number;
  readonly turn?: number;
}

const flier =
  (id: Id, acts: (i: number) => Act, blows: Readonly<Record<number, 'hit' | 'kill'>> = {}): Take['make'] =>
  async () => {
    const bytes = await readFile(`public/assets/enemies/crowd/${id}.glb`);
    const { scene } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(new Uint8Array(bytes).buffer, '');
    const parts: KitPart[] = [];
    const shapes: THREE.BufferGeometry[] = [];
    const box = new THREE.Box3();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const { local, motion, finish } = mesh.userData as { local: number[]; motion?: Motion; finish: string };
      const place = new THREE.Matrix4().fromArray(local);
      shapes.push(mesh.geometry);
      parts.push({
        key: String(shapes.length - 1),
        bone: 'body',
        lamp: finish === 'optic',
        local: place,
        color: new THREE.Color(),
        motion: motion ? { ...motion, axis: new THREE.Vector3(...motion.axis).normalize() } : null,
      });
      mesh.geometry.computeBoundingBox();
      box.union((mesh.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(place));
    });
    const middle = (box.min.y + box.max.y) / 2;
    const caster = id === 'astrolabe_arbiter';
    const own: Flier = FLIERS[id];
    const floating = new Floating(() => false);
    floating.feel = feelOf(id);
    floating.max = 100;
    const shapeOf = (p: KitPart) => shapes[Number(p.key)] as THREE.BufferGeometry;
    const wreck = new Wreck(parts, shapeOf, middle, box.min.y, feelOf(id)?.fall);
    const locals = parts.map(() => new THREE.Matrix4());
    const tilt: DroneTilt = { pitch: 0, roll: 0, lift: 0 };
    const world = new THREE.Matrix4();
    const crash = { left: 0, ahead: -1, seed: 0.3, calm: false };
    const times = caster ? ENEMY_STATS.heretic : ENEMY_STATS.drone;
    let died = -1;
    let z = 0;
    return (i) => {
      const blow = blows[i];
      if (blow === 'kill') died = i;
      else if (blow) floating.struck({ amount: 40, crit: false, dirX: -0.6, dirZ: -0.8 }, 0);
      if (died >= 0) {
        const s = Math.min(i - died, WRECK.over);
        wreck.body(s, crash, world);
        wreck.pose(s, crash, i / 60, world, locals);
        world.setPosition(
          world.elements[12] as number,
          world.elements[13] as number,
          (world.elements[14] as number) + z,
        );
      } else {
        const { state, steps, goes = 0, turn = 0 } = acts(i);
        z += (goes * 3) / 60;
        flierStance(tilt, own, i / 60, 0.3, state, steps, false, tempoOf(id), turn, goes, times);
        floating.add(tilt, 1 / 60, 0);
        const lean = 0.25 * goes * own.leans[0];
        // Drones turn about their middle, the caster about the floor.
        const about = caster ? 0 : middle;
        world.compose(
          new THREE.Vector3(
            (tilt.left ?? 0) + floating.x,
            about + tilt.lift,
            (tilt.ahead ?? 0) + floating.z + z,
          ),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(tilt.pitch + (caster ? 0 : lean), tilt.yaw, tilt.roll, 'YXZ'),
          ),
          new THREE.Vector3(1, 1, 1),
        );
        world.multiply(new THREE.Matrix4().makeTranslation(0, -about, 0));
        for (const [k, p] of parts.entries())
          moved(
            p,
            i / 60,
            locals[k] as THREE.Matrix4,
            p.motion ? own.limb(p.motion.axis.y, p.motion.speed, tilt.open ?? 0) : 0,
          );
      }
      const at = world.clone();
      const bodies = () =>
        parts.map((p, k) =>
          rigid(shapeOf(p), new THREE.Matrix4().multiplyMatrices(at, locals[k] as THREE.Matrix4)),
        );
      return { bodies, x: 0, z };
    };
  };

const attack =
  (id: Id, turn: number) =>
  (i: number): Act => {
    const { windup, active, recover } = id === 'astrolabe_arbiter' ? ENEMY_STATS.heretic : ENEMY_STATS.drone;
    const at = i - 10;
    if (at < 0 || at >= windup + active + recover) return { state: 'chase', steps: 0 };
    if (at < windup) return { state: 'windup', steps: at, turn };
    if (at < windup + active) return { state: 'strike', steps: at - windup, turn };
    return { state: 'recover', steps: at - windup - active, turn };
  };
const waits = (): Act => ({ state: 'chase', steps: 0 });
const NAMES: Readonly<Record<Id, string>> = {
  sodium_arc_drone: 'fork',
  prism_caster: 'prism',
  synaptic_weaver: 'weaver',
  astrolabe_arbiter: 'arbiter',
};
const metres = 3.4;

export const flierTakes: Readonly<Record<string, Take>> = Object.assign(
  {},
  ...(Object.keys(FLIERS) as Id[]).map((id) => ({
    [`${NAMES[id]}-idle`]: { steps: 270, strip: [0, 264], metres, make: flier(id, waits) },
    [`${NAMES[id]}-walk`]: {
      steps: 150,
      strip: [20, 130],
      metres,
      make: flier(id, () => ({ state: 'chase', steps: 0, goes: 0.8 })),
    },
    [`${NAMES[id]}-attack`]: { steps: 110, strip: [8, 96], metres, make: flier(id, attack(id, 0)) },
    [`${NAMES[id]}-attack2`]: { steps: 110, strip: [8, 96], metres, make: flier(id, attack(id, 1)) },
    [`${NAMES[id]}-hit`]: { steps: 120, strip: [8, 74], metres, make: flier(id, waits, { 10: 'hit' }) },
    [`${NAMES[id]}-death`]: { steps: 70, strip: [8, 52], metres, make: flier(id, waits, { 10: 'kill' }) },
  })),
);
