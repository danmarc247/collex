/** An Fx over a running Zone, for the tests of what a fight leaves on the floor. */
import * as THREE from 'three/webgpu';
import { afterEach } from 'vitest';
import { QUALITY, type TierName } from '../../../src/engine/quality';
import {
  createDropMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../../src/game/view/fx';
import { type DecalSpec, decalSpec } from '../../../src/game/view/fx/decals';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import { observeWorld } from '../../../src/sim/observations';
import type { SimEvent } from '../../../src/sim/world/events';
import { walkable } from '../../../src/sim/world/nav';
import type { Sim } from '../../../src/sim/world/sim';
import { zoneSim } from '../view/litter/zoneSims';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0).reverse()) c();
});

const cam = new CameraBasis();
cam.update(new THREE.PerspectiveCamera());

/** An Fx over a running Zone that records what it writes into the shared batch of ground marks. */
export function stage(tier: TierName = 'mid', sim: Sim = zone()) {
  const material = createEnemyArsenalMaterial();
  const fx = new Fx(QUALITY[tier], material, (t) => createDropMaterial(t));
  cleanups.push(() => {
    fx.dispose();
    material.dispose();
  });
  const pushed: DecalSpec[] = [];
  const push = fx.decalsAlpha.push.bind(fx.decalsAlpha);
  fx.decalsAlpha.push = (d) => {
    pushed.push({ ...decalSpec(), ...d, color: d.color.clone() });
    push(d);
  };
  const look: ActorLookup = {
    position: () => false,
    kind: () => null,
    canStrike: () => true,
    player: { x: 0, z: 0, ok: true },
  };
  let time = 0;
  const draw = (events: readonly SimEvent[] = [], dt = 1 / 60) => {
    time += dt;
    const hero = observeWorld(sim).players[0]?.position;
    if (hero) Object.assign(look.player, { x: hero.x, z: hero.z });
    fx.onEvents(events, time, look);
    pushed.length = 0;
    fx.update(sim, 1, time, dt, cam);
    return pushed;
  };
  draw();
  return { fx, sim, draw };
}

export function zone(id = 'corroded_noir'): Sim {
  return zoneSim(id);
}

export const heroAt = (sim: Sim) => observeWorld(sim).players[0]?.position as { x: number; z: number };
export const shot = (weapon: string, x: number, z: number): SimEvent => ({
  type: 'shot',
  entity: 1,
  weapon,
  x,
  z,
  angle: 0,
});
export const hit = (x: number, z: number, killed = false): SimEvent => ({
  type: 'hit',
  target: 9,
  x,
  z,
  amount: 5,
  crit: false,
  player: false,
  killed,
});

/** Places of the floor, a good step apart, each at least a metre from anything solid. */
export function openPlaces(sim: Sim, apart = 1.6): { x: number; z: number }[] {
  const places: { x: number; z: number }[] = [];
  for (let z = 0; z < sim.nav.h * 1.2; z += apart)
    for (let x = 0; x < sim.nav.w * 1.2; x += apart) {
      const ring = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
      if (
        walkable(sim.nav, x, z) &&
        ring.every((a) => walkable(sim.nav, x + Math.sin(a) * 1.6, z + Math.cos(a) * 1.6))
      )
        places.push({ x, z });
    }
  return places;
}
