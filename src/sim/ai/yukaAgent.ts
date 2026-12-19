/**
 * Headless Yuka (`yuka@0.7.8`) Enemy, Encounter & NPC Autonomous Agent Adapter (`src/sim/`).
 *
 * Pure headless math (zero Three.js, zero DOM, fixed-step `dt = 1/60` deterministic):
 *  - `Vehicle` + `ArriveBehavior` / `SeekBehavior` / `EvadeBehavior` / `SeparationBehavior`
 *  - `StateMachine` (Patrol -> Alert -> Engage -> Flank -> Retreat) driven alongside `@yantra-core/sutra`
 *  - `EntityManager` encounter coordinator for packs and Outpost NPCs.
 */
import * as YUKA from 'yuka';
import type { TacticalIntent } from './sutraRules';

export interface YukaEncounterAgent {
  readonly id: number;
  readonly vehicle: YUKA.Vehicle;
  readonly seek: YUKA.SeekBehavior;
  readonly arrive: YUKA.ArriveBehavior;
  readonly flee: YUKA.FleeBehavior;
  syncFromSim(x: number, z: number, vx: number, vz: number, maxSpeed: number): void;
  applyIntent(intent: TacticalIntent, targetX: number, targetZ: number): void;
}

export class YukaEncounterCoordinator {
  readonly manager = new YUKA.EntityManager();
  private readonly agents = new Map<number, YukaEncounterAgent>();

  ensureAgent(id: number, x: number, z: number, maxSpeed: number): YukaEncounterAgent {
    const existing = this.agents.get(id);
    if (existing) return existing;

    const vehicle = new YUKA.Vehicle();
    vehicle.position.set(x, 0, z);
    vehicle.maxSpeed = maxSpeed;
    vehicle.maxForce = maxSpeed * 6;
    vehicle.updateNeighborhood = true;
    vehicle.neighborhoodRadius = 2.6;

    const seek = new YUKA.SeekBehavior(new YUKA.Vector3(x, 0, z));
    seek.active = false;
    const arrive = new YUKA.ArriveBehavior(new YUKA.Vector3(x, 0, z), 1.4, 0.25);
    arrive.active = false;
    const flee = new YUKA.FleeBehavior(new YUKA.Vector3(x, 0, z), 6.5);
    flee.active = false;
    const separation = new YUKA.SeparationBehavior();
    separation.weight = 1.25;

    vehicle.steering.add(seek);
    vehicle.steering.add(arrive);
    vehicle.steering.add(flee);
    vehicle.steering.add(separation);
    this.manager.add(vehicle);

    const agent: YukaEncounterAgent = {
      id,
      vehicle,
      seek,
      arrive,
      flee,
      syncFromSim(sx, sz, vx, vz, speed) {
        vehicle.position.set(sx, 0, sz);
        vehicle.velocity.set(vx, 0, vz);
        vehicle.maxSpeed = speed;
        vehicle.maxForce = speed * 6;
      },
      applyIntent(intent, tx, tz) {
        seek.active = false;
        arrive.active = false;
        flee.active = false;
        if (intent === 'retreat' || intent === 'kite') {
          flee.target.set(tx, 0, tz);
          flee.active = true;
        } else if (intent === 'flank') {
          // Perpendicular flank offset relative to target
          const dx = tx - vehicle.position.x;
          const dz = tz - vehicle.position.z;
          const len = Math.hypot(dx, dz) || 1;
          const side = id % 2 === 0 ? 1 : -1;
          seek.target.set(tx + (-dz / len) * 2.4 * side, 0, tz + (dx / len) * 2.4 * side);
          seek.active = true;
        } else if (intent === 'strike') {
          arrive.target.set(tx, 0, tz);
          arrive.active = true;
        } else {
          seek.target.set(tx, 0, tz);
          seek.active = true;
        }
      },
    };
    this.agents.set(id, agent);
    return agent;
  }

  removeAgent(id: number): void {
    const a = this.agents.get(id);
    if (!a) return;
    this.manager.remove(a.vehicle);
    this.agents.delete(id);
  }

  step(dt: number): void {
    this.manager.update(dt);
  }

  clear(): void {
    this.manager.clear();
    this.agents.clear();
  }
}
