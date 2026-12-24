/**
 * Live state of the Sector III hub and zones for the current level: stepped by the Sector III
 * module, read by the view. Rebuilt whenever the level changes.
 */
import type { Sim } from '../../world/sim';
import { Health, IsPlayer, Position } from '../../world/traits';
import { applyAilmentBuildup } from '../ailments';
import { hazardHit } from '../hazardTicks';
import { emit, type SimInternal } from '../internal';
import {
  LASER_PRISM_DEFAULT_OPTIC_BUILDUP,
  type LaserPrismSystemState,
  stepLaserPrismSystem,
} from '../laserPrism';
import { createSector3ProgressState, type Sector3ProgressState } from '../sector3Progress';
import {
  buildBloomLayoutForLevel,
  createPrismStateForLevel,
  type GalleryZoneId,
  isGalleryZoneId,
  triptychPositionsForLevel,
} from './galleryArena';
import {
  createHubGalleryState,
  type HubGalleryState,
  stepHubGalleryState,
  syncHubGalleryPortalsWithProgress,
} from './hubGallery';
import {
  activateTriptychMonolith,
  type BloomGalleryLayout,
  createTriptychMonolithState,
  stepTriptychMonolithState,
  type TriptychMonolithZoneState,
} from './opticZones';

export interface Sector3ZoneRuntimeState {
  readonly levelKey: string;
  readonly activeZoneId: 'hub_gallery' | GalleryZoneId;
  hubGallery: HubGalleryState | null;
  bloomLayout: BloomGalleryLayout | null;
  triptych: TriptychMonolithZoneState | null;
  laserPrism: LaserPrismSystemState | null;
}

type SimWithGallery = Sim & {
  sector3Progress?: Sector3ProgressState;
  sector3ZoneRuntime?: Sector3ZoneRuntimeState;
};

export function readGalleryRuntime(sim: Sim): Sector3ZoneRuntimeState | undefined {
  return (sim as SimWithGallery).sector3ZoneRuntime;
}

export function stepGalleryRuntime(sim: Sim): void {
  const s = sim as SimWithGallery;
  const id = sim.level?.tilesetId;
  const zoneId = id === 'hub_gallery' || isGalleryZoneId(id) ? id : null;
  if (!zoneId) {
    s.sector3ZoneRuntime = undefined;
    return;
  }

  const seed = sim.level.seed | 0;
  const levelKey = `${zoneId}:${seed}`;
  const progress = s.sector3Progress ?? createSector3ProgressState();
  let runtime = s.sector3ZoneRuntime;
  if (!runtime || runtime.levelKey !== levelKey) {
    runtime = {
      levelKey,
      activeZoneId: zoneId,
      hubGallery: zoneId === 'hub_gallery' ? createHubGalleryState(seed, progress) : null,
      bloomLayout: zoneId === 'bloom_gallery' ? buildBloomLayoutForLevel(sim.level) : null,
      triptych:
        zoneId === 'triptych_monolith'
          ? createTriptychMonolithState(seed, { positions: triptychPositionsForLevel(sim.level) })
          : null,
      laserPrism: zoneId === 'polarized_prism' ? createPrismStateForLevel(sim.level) : null,
    };
    s.sector3ZoneRuntime = runtime;
  }

  if (runtime.hubGallery) {
    runtime.hubGallery = stepHubGalleryState(
      syncHubGalleryPortalsWithProgress(runtime.hubGallery, progress),
      1,
    );
  }
  if (runtime.triptych) stepTriptych(sim as SimInternal, runtime);
  if (runtime.laserPrism) stepPrism(sim as SimInternal, runtime);
}

/** Interact next to a monolith aligns it; the wrong order resets all three. */
function stepTriptych(sim: SimInternal, runtime: Sector3ZoneRuntimeState): void {
  if (!runtime.triptych) return;
  let state = stepTriptychMonolithState(runtime.triptych, 1).state;
  const pe = sim.world.queryFirst(IsPlayer, Position);
  const pos = pe?.get(Position);
  if (sim.interactPressed && pos) {
    let nearest: (typeof state.monoliths)[number] | null = null;
    let best = Infinity;
    for (const m of state.monoliths) {
      const d = Math.hypot(m.x - pos.x, m.z - pos.z);
      if (d <= m.interactionRadius && d < best) {
        nearest = m;
        best = d;
      }
    }
    if (nearest && !nearest.aligned) {
      const res = activateTriptychMonolith(state, nearest.id);
      state = res.state;
      for (const ev of res.events) {
        const line =
          ev.type === 'monolithSequenceReset'
            ? 'Alignment rejected. Start again: left, centre, right.'
            : ev.type === 'lightWallOpened'
              ? 'Light wall is down.'
              : ev.type === 'monolithAligned'
                ? `Monolith ${ev.sequenceStep} of 3 aligned.`
                : null;
        if (line) emit(sim, { type: 'bark', speaker: 'K-04', line });
      }
    }
  }
  runtime.triptych = state;
}

function stepPrism(sim: SimInternal, runtime: Sector3ZoneRuntimeState): void {
  if (!runtime.laserPrism) return;
  const pos = sim.player?.get(Position);
  const hp = sim.player?.get(Health);
  const targets =
    pos && hp ? [{ id: 'player', position: { x: pos.x, z: pos.z }, radius: 0.45, hp: hp.hp }] : [];
  const res = stepLaserPrismSystem(runtime.laserPrism, targets, 1);
  runtime.laserPrism = res.state;
  const damage = res.targetResults.player?.damageTaken ?? 0;
  // Through hurtPlayer, so dodge frames, armour, shields and death all apply.
  if (!pos || damage <= 0 || !hazardHit(sim, damage, pos.x, pos.z, 'laser_prism')) return;
  applyAilmentBuildup(sim, 'burn', LASER_PRISM_DEFAULT_OPTIC_BUILDUP, 'laser_prism', { id: 'laser_prism' });
}
