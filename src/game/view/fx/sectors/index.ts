/**
 * Abilities, elite affixes, boss attacks and floor hazards of Sectors III to V, drawn from the simulation state.
 * Everything exists from the start, so the loading warm-up compiles it before a fight begins.
 */
import * as THREE from 'three/webgpu';
import { observeWorld } from '../../../../sim/observations';
import type { Sim } from '../../../../sim/world/sim';
import type { DecalBatch } from '../decals';
import { bossShock } from './bossShock';
import { playerPosition, type SectorFrame } from './frame';
import { inspectorMarks } from './inspector';
import { Marks } from './marks';
import { createEnergyMaterial, createHardwareMaterial } from './materials';
import { Sector3Effects } from './sector3';
import { Sector4Effects } from './sector4';
import { Sector5Effects } from './sector5';
import { ZoneHazardEffects } from './zoneHazards';

type MutableSectorFrame = { -readonly [K in keyof SectorFrame]: SectorFrame[K] };

export class SectorFx {
  readonly group = new THREE.Group();
  readonly sector3: Sector3Effects;
  readonly sector4: Sector4Effects;
  readonly sector5: Sector5Effects;
  readonly hazards: ZoneHazardEffects;
  calm = false;
  private readonly metal = createHardwareMaterial();
  private readonly glass = createEnergyMaterial();
  private readonly marks: Marks;
  private readonly playerAt = { x: 0, z: 0 };
  private readonly frame: MutableSectorFrame;

  constructor(
    private readonly decals: DecalBatch,
    compact = false,
  ) {
    this.group.name = 'sector_effects';
    this.marks = new Marks(decals);
    this.frame = {
      sim: null as unknown as Sim,
      tick: 0,
      time: 0,
      alpha: 0,
      calm: false,
      marks: this.marks,
      player: null,
    };
    this.sector3 = new Sector3Effects(this.metal, this.glass, compact);
    this.sector4 = new Sector4Effects(this.metal, this.glass, compact);
    this.sector5 = new Sector5Effects(this.metal, this.glass, compact);
    this.hazards = new ZoneHazardEffects(this.metal, this.glass);
    this.group.add(this.hazards.group, this.sector3.group, this.sector4.group, this.sector5.group);
  }

  /** Between `begin` and `end` of the decal batch, before the attack markers: later marks lie on top. */
  update(sim: Sim, alpha: number, time: number): void {
    const obs = observeWorld(sim);
    const frame = this.frame;
    frame.sim = sim;
    frame.alpha = alpha;
    frame.time = time;
    frame.tick = obs.tick;
    frame.calm = this.calm;
    frame.player = playerPosition(sim, alpha, this.playerAt);
    const whiteFloor = obs.effects.bleach !== null;
    this.decals.lightFloor.value = whiteFloor ? 1 : 0;
    this.hazards.update(frame);
    this.sector3.update(frame);
    this.sector4.update(frame);
    this.sector5.update(frame);
    bossShock(frame, whiteFloor);
    inspectorMarks(frame, whiteFloor);
  }

  dispose(): void {
    this.hazards.dispose();
    this.sector3.dispose();
    this.sector4.dispose();
    this.sector5.dispose();
    this.metal.dispose();
    this.glass.dispose();
    this.group.removeFromParent();
  }
}
