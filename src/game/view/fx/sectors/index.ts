/**
 * Abilities, elite affixes and boss attacks of Sectors III to V, drawn from the simulation state.
 * Everything exists from the start, so the loading warm-up compiles it before a fight begins.
 */
import * as THREE from 'three/webgpu';
import type { Sim } from '../../../../sim/sim';
import { Clock } from '../../../../sim/traits';
import type { DecalBatch } from '../decals';
import { playerPosition, type SectorFrame } from './frame';
import { Marks } from './marks';
import { createEnergyMaterial, createHardwareMaterial } from './materials';
import { Sector3Effects } from './sector3';

export class SectorFx {
  readonly group = new THREE.Group();
  readonly sector3: Sector3Effects;
  calm = false;
  private readonly metal = createHardwareMaterial();
  private readonly glass = createEnergyMaterial();
  private readonly marks: Marks;

  constructor(decals: DecalBatch) {
    this.group.name = 'sector_effects';
    this.marks = new Marks(decals);
    this.sector3 = new Sector3Effects(this.metal, this.glass);
    this.group.add(this.sector3.group);
  }

  /** Between `begin` and `end` of the decal batch, before the attack markers: later marks lie on top. */
  update(sim: Sim, alpha: number, time: number): void {
    const frame: SectorFrame = {
      sim,
      alpha,
      time,
      tick: sim.world.get(Clock)?.tick ?? 0,
      calm: this.calm,
      marks: this.marks,
      player: playerPosition(sim, alpha),
    };
    this.sector3.update(frame);
  }

  dispose(): void {
    this.sector3.dispose();
    this.metal.dispose();
    this.glass.dispose();
    this.group.removeFromParent();
  }
}
