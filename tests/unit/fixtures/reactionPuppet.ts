/** The stance puppet with the reaction layer on top, driven as actorSync.ts does it. */
import * as THREE from 'three/webgpu';
import { Reactions, type Room } from '../../../src/game/view/actors/reactions';
import type { HitSign } from '../../../src/game/view/actors/reactions/blow';
import { layered } from '../../../src/game/view/actors/reactions/wiring';
import type { StanceRole } from '../../../src/game/view/actors/stance/table';
import type { WeaponClass } from '../../../src/sim/items';
import { puppet } from './stancePuppet';

const FREE: Room = (_x, _z, _dx, _dz, far) => far;
/** Ways a blow pushes a figure that looks along z. */
export const FROM = {
  front: { dirX: 0, dirZ: -1 },
  back: { dirX: 0, dirZ: 1 },
  /** From its left, pushing it to its right. */
  left: { dirX: -1, dirZ: 0 },
  right: { dirX: 1, dirZ: 0 },
} as const;
export const LIGHT = { amount: 5, crit: false } as const;
export const HARD = { amount: 60, crit: true } as const;

export async function reactor(role: StanceRole, how: { calm?: boolean; seed?: number; kit?: string } = {}) {
  const p = await puppet(role, how);
  const seed = how.seed ?? 0.3;
  const r = new Reactions(p.rig, role, seed, true, () => how.calm ?? false, how.kit);
  p.rig.afterUpdate = layered(p.rig, p.stance, r);
  r.follow('chase', true, 100);
  p.play('chase', 60);
  const root = p.rig.root;
  return {
    p,
    r,
    hit: (sign: HitSign, weapon?: WeaponClass) => r.struck(sign, 0, weapon),
    /** Goes on standing for `count` steps. */
    wait(count: number, each?: (i: number) => void) {
      p.play('chase', count, {}, each);
      return this;
    },
    /** Kills it and plays the steps after. The root moves as in the game. */
    kill(sign: HitSign, count: number, weapon?: WeaponClass, each?: (i: number) => void, room: Room = FREE) {
      r.killed(sign, 0, 0, 0, weapon, room);
      for (let i = 0; i < count; i++) {
        root.position.set(0, 0, 0);
        root.rotation.y = 0;
        r.dead(i);
        r.place(root);
        p.die(1);
        root.updateMatrixWorld(true);
        each?.(i);
      }
      return this;
    },
    /** Lowest and highest joint over the floor, in metres. */
    span() {
      const ys = [
        'hips',
        'chest',
        'head',
        'footl',
        'footr',
        'lowerlegl',
        'lowerlegr',
        'lowerarml',
        'lowerarmr',
      ].map((n) => p.at(n).y);
      return { low: Math.min(...ys), high: Math.max(...ys) };
    },
    at: (name: string) => p.bone(name).getWorldPosition(new THREE.Vector3()),
  };
}
