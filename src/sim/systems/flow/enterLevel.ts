import type { Entity } from 'koota';
import type { Sector2ZoneIdContract } from '../../content/contracts';
import { deriveSeed } from '../../core';
import { restock, restockContext, unlockOutpostsForSector } from '../../economy';
import { floorGuardHp, speciesById } from '../../enemies';
import { buildLevel, campaignPopulation, isAmbush, type Level } from '../../level';
import { STIM } from '../../tuning';
import type { SceneId } from '../../world/actions';
import { prepareBossRoutes } from '../../world/bossRoute';
import { buildNav, invalidateFlow } from '../../world/nav';
import { shiftOnEntry } from '../../world/shiftIntro';
import {
  Body,
  Clock,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../../world/traits';
import { registerLiveBoss } from '../bossChoreography';
import { beginCampaignFloor } from '../campaignXp';
import { recoverToNearestWalkable } from '../collide';
import { spawnEnemy } from '../combat';
import { clearPlayerArmorShred } from '../combat/combatModifiers';
import { setSpecies } from '../enemies/species';
import { emit, inventory, must, run, type SimInternal } from '../internal';
import { lateFloorPlan, setLateSectorRun } from '../lateSectorRun';
import { resetNpcs } from '../npcs';
import { resetPaint } from '../paint';
import { clearPassingEffects } from '../playerRecovery';
import { beginPoint } from '../pointOfInterest';
import { inActivePrologue } from '../prologueStep';
import { spawnProps } from '../props';
import { createProvingBay, resolveProvingBayCenter } from '../provingBay';
import { endTrial } from '../provingBay/trials/session';
import { recoverFloor } from '../recovery';
import { beginReplayFloor } from '../replayContracts/begin';
import { contractPopulation } from '../replayContracts/population';
import { addSideRoom } from '../replayContracts/sideRoom';
import { placeInspector } from '../rogueInspectors/place';
import type { Sector1PacingProfile } from '../sectorFloorDescent';
import { cancelActiveSkill, getSkillLoadout } from '../skills';
import { setSupportRole, supportState } from '../supportRoles/state';
import { foundryZoneFor, isFoundryGround } from '../zones/foundryGround';
import { getCampaignZoneEffectiveLevel, restockLevel, sceneLevel, vendorStock } from './campaign';
import { clearFloorStores } from './clearFloorStores';
import { ensurePlayer, refreshStats } from './playerStats';
import { ensureSector1State } from './sector1/state';
import { ensureSector2State, requireSector2Ops } from './sector2/state';
import { ensureSector3State } from './sector3/state';

/**
 * Replaces the level: despawns everything but the player and the world traits, builds the next level,
 * resets paint, respawns props and enemies. The `level` event goes first in this step's events.
 */
export function loadLevel(sim: SimInternal, scene: SceneId, depth: number): void {
  const r = run(sim.world);
  const seed = must(sim.world.get(Clock)).seed;
  enterLevel(sim, buildLevel(scene, levelSeed(seed, scene, depth, r.sectorsCleared), depth), scene, depth);
}

/** Seed of a level: master seed, scene, floor and how many sectors were cleared before. */
export function levelSeed(seed: number, scene: SceneId, depth: number, sectorsCleared: number): number {
  return deriveSeed(seed, `${scene}:${depth}:${sectorsCleared}`);
}

/** Like loadLevel with an already built level. */
export function enterLevel(
  sim: SimInternal,
  built: Level,
  scene: SceneId,
  depth: number,
  options?: { readonly skipOutpostUnlock?: boolean },
): void {
  const world = sim.world;
  endTrial(sim);
  recoverFloor(sim, inventory(world));
  clearFloorStores(sim);
  for (const e of world.query(Position)) if (e !== sim.player) e.destroy();
  sim.enemyExtra.clear();
  sim.projExtra.clear();
  sim.noPickup.clear();
  sim.brokenProps.clear();
  sim.pendingHits = [];
  sim.pendingExplosions = [];
  sim.guards = 0;
  sim.levelKills = 0;
  sim.sector2EntityMeta = {};

  const s1 = ensureSector1State(sim);
  if (!s1.transitioningSector1) {
    s1.activeZoneId = null;
    s1.descent = null;
    s1.bossEntity = null;
    s1.lastDescentEvents = [];
  }
  const s2 = ensureSector2State(sim);
  if (!s2.transitioningSector2) {
    s2.activeZoneId = null;
    s2.descent = null;
    s2.zoneLevel = null;
    s2.bossLevel = null;
    s2.bossEntity = null;
    s2.lastDescentEvents = [];
  }
  const s3 = ensureSector3State(sim);
  if (!s3.transitioningSector3) {
    s3.activeZoneId = null;
    s3.descent = null;
    s3.zoneLevel = null;
    s3.bossLevel = null;
    s3.bossEntity = null;
    s3.lastDescentEvents = [];
  }
  const late = lateFloorPlan(sim);
  if (!late) setLateSectorRun(sim, null);

  const r = run(world);
  if (sim.shiftIntro && built.zoneId !== 'zone0_prologue') {
    const hub = scene === 'hub' ? depth : null;
    sim.shiftIntro = shiftOnEntry(sim.shiftIntro, hub, r.outpost, sim.level.zoneId);
  }
  if (scene === 'hub' && depth > r.outpost) {
    r.outpost = Math.min(4, depth);
    world.set(Run, r);
  }
  const clockSeed = must(world.get(Clock)).seed;
  sim.provingBay =
    scene === 'hub' ? createProvingBay({ seed: clockSeed, center: resolveProvingBayCenter(built) }) : null;
  if (scene === 'hub' && depth === 2) built.tilesetId = 'hub_gallery';
  const transitioningZone =
    s1.transitioningSector1 || s2.transitioningSector2 || s3.transitioningSector3 || late !== null;
  const profile = s1.transitioningSector1
    ? s1.pendingDifficultyProfile
    : s2.transitioningSector2
      ? s2.pendingDifficultyProfile
      : s3.transitioningSector3
        ? s3.pendingDifficultyProfile
        : (late?.profile ?? null);
  const zoneHere = s2.transitioningSector2 ? s2.pendingZoneId : (built.zoneId ?? built.tilesetId);
  if (transitioningZone && profile) addSideRoom(sim, built, zoneHere, profile);
  sim.level = built;
  sim.nav = buildNav(sim.level);
  resetNpcs(sim, scene);
  invalidateFlow(sim.nav);
  sim.p.moveGoal = -1;
  sim.p.moveField = new Uint16Array(sim.level.w * sim.level.h);
  resetPaint(sim);

  ensurePlayer(sim);
  const pe = must(sim.player);
  const startPos = { x: sim.level.start.x, z: sim.level.start.z };
  recoverToNearestWalkable(sim.nav, startPos, must(pe.get(Body)).radius);
  pe.set(Position, { x: startPos.x, z: startPos.z });
  pe.set(PrevPosition, { x: startPos.x, z: startPos.z });
  pe.set(Velocity, { x: 0, z: 0 });
  const f = must(pe.get(Facing));
  pe.set(Facing, { angle: f.angle, prev: f.angle });
  const P = must(pe.get(Player));
  if (P.state !== 'dead') {
    P.state = 'idle';
    P.stateSteps = 0;
  }
  P.attackSteps = 0;
  P.iframes = 0;
  P.stillSteps = 0;
  pe.set(Player, P);
  sim.p.stillFriction = 0;
  sim.p.dodgeBufferSteps = 0;
  clearPlayerArmorShred(sim);

  spawnProps(sim);
  prepareBossRoutes(sim.nav);
  const rawLevel =
    s2.transitioningSector2 && s2.pendingZoneLevel !== null
      ? s2.pendingZoneLevel
      : s3.transitioningSector3 && s3.pendingZoneLevel !== null
        ? s3.pendingZoneLevel
        : (late?.level ?? sceneLevel(scene) + (profile?.lootTierBonus ?? 0));
  const level = getCampaignZoneEffectiveLevel(sim, rawLevel);
  let resolvedFoundryZone: Sector2ZoneIdContract | null = null;
  if (isFoundryGround(scene, built.tilesetId)) {
    resolvedFoundryZone = foundryZoneFor(s2.pendingZoneId ?? built.zoneId ?? built.tilesetId, built.seed);
    built.zoneId = built.zoneId ?? resolvedFoundryZone;
    built.tilesetId = built.tilesetId ?? resolvedFoundryZone;
    if (sim.act2Hazards) {
      requireSector2Ops().transitionAct2Zone(sim, resolvedFoundryZone, built.seed);
    }
    if (sim.outpostServices && !options?.skipOutpostUnlock) {
      unlockOutpostsForSector(sim.outpostServices, 2);
    }
  } else if (sim.act2Hazards) {
    const ops2 = requireSector2Ops();
    ops2.transitionAct2Zone(sim, 'hub_foundry', built.seed);
    ops2.resetAct2HazardExposure(sim);
  }
  if (
    !options?.skipOutpostUnlock &&
    sim.outpostServices &&
    ((scene === 'hub' && depth >= 1) || r.outpost >= 1 || s1.progress.outpost2GateState === 'authorized_open')
  ) {
    const unlockedSector = Math.min(5, Math.max(2, scene === 'hub' ? depth + 1 : 2, r.outpost + 1)) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    unlockOutpostsForSector(sim.outpostServices, unlockedSector);
  }

  const zoneFloor = profile && {
    zoneId:
      (s1.transitioningSector1
        ? (profile as Partial<Sector1PacingProfile>).zoneId
        : (resolvedFoundryZone ?? built.tilesetId)) ?? '',
    floor: profile.floorIndex,
    totalFloors: profile.totalFloors,
  };
  beginReplayFloor(sim, built, zoneFloor);
  if (transitioningZone) built.spawns = contractPopulation(sim, built, campaignPopulation(built, r.level));
  const roomKind = new Map(sim.level.rooms.map((room) => [room.id, room.kind]));
  const placed: { entity: Entity; elite: boolean; contractElite?: boolean | undefined }[] = [];
  const spawnedFoundryEntries: {
    entity: number;
    kind: string;
    species?: string;
    x: number;
    z: number;
    elite: boolean;
    level: number;
  }[] = [];
  const guardHp = floorGuardHp(built.tilesetId ?? '', !!resolvedFoundryZone, !!late);
  for (const s of sim.level.spawns) {
    if (isAmbush(sim.level, s)) continue;
    const kind = roomKind.get(s.room);
    const species = s.species && !s.elite ? speciesById(s.species) : undefined;
    const baseHpMult = s.kind === 'understudy' ? guardHp : (species?.hpMult ?? 1);
    const hpMult = profile ? baseHpMult * profile.enemyHpMultiplier : species?.hpMult;
    const e = spawnEnemy(sim, s.kind, s.x, s.z, {
      hpMult,
      damageMult: profile?.enemyDamageMult,
      pack: s.pack,
      elite: s.elite,
      level,
      guard: transitioningZone ? false : kind === 'elite' || kind === 'boss',
      angle: sim.rng.spawn.range(-Math.PI, Math.PI),
    });
    setSpecies(sim, e, s.species);
    if (s.support) setSupportRole(sim, e, s.support);
    // Sector II bosses follow from their metadata below
    if (s.kind === 'understudy' && !resolvedFoundryZone)
      registerLiveBoss(sim, e, { zoneId: built.tilesetId });
    placed.push({ entity: e, elite: s.elite && !s.contractElite, contractElite: s.contractElite });
    if (resolvedFoundryZone) {
      spawnedFoundryEntries.push({
        entity: e as number,
        kind: s.kind,
        species: s.species,
        x: s.x,
        z: s.z,
        elite: s.elite,
        level,
      });
    }
  }
  if (resolvedFoundryZone && spawnedFoundryEntries.length > 0) {
    const metas = requireSector2Ops().buildSpawnMetadata(
      resolvedFoundryZone,
      spawnedFoundryEntries,
      built.seed,
    );
    sim.sector2EntityMeta ??= {};
    for (const meta of metas) {
      // a support enemy has its role instead of a foundry ability
      if (supportState(world, meta.entity as Entity)) continue;
      sim.sector2EntityMeta[meta.entity] = meta;
    }
  }

  if (zoneFloor) {
    beginCampaignFloor(sim, {
      ...zoneFloor,
      layout: scene === 'tenement' ? 'tenement' : 'foundry',
      placed,
    });
  }
  beginPoint(sim, { level, hpMult: profile?.enemyHpMultiplier, damageMult: profile?.enemyDamageMult });
  placeInspector(sim, placed);

  r.scene = scene;
  r.depth = depth;
  r.nearStation = '';
  r.nearStationIndex = -1;
  r.exitOpen = transitioningZone || inActivePrologue(sim) ? false : scene !== 'hub' && sim.guards === 0;
  world.set(Run, r);

  sim.events.unshift({ type: 'level', scene, depth });
  sim.traveled = true;
  cancelActiveSkill(getSkillLoadout(sim));
  if (r.exitOpen) emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });

  if (scene === 'hub') {
    const inv = inventory(world);
    restock(sim.rng.loot, vendorStock(sim), inv, restockContext(r, restockLevel(sim)));
    inv.stims = Math.max(inv.stims, STIM.minAfterHub);
    clearPassingEffects(sim);
    refreshStats(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: h.max, max: h.max });
  }
}
