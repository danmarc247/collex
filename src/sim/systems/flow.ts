import type { Actions, Command, SceneId } from '../actions';
import { linear, rounded } from '../curves';
import { restock } from '../economy';
import { speciesById } from '../enemies/tilesets';
import { conditionalStats, itemEffects, removeItem, sheet } from '../items';
import { ITEM_SLOTS, type ItemSlot, STAT_KEYS, type Stats } from '../items/types';
import { buildLevel } from '../level';
import type { Level } from '../level/schema';
import { buildNav, invalidateFlow } from '../nav';
import { deriveSeed } from '../rng';
import {
  Body,
  Clock,
  Facing,
  Health,
  IsPlayer,
  PaintGrid,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
  VendorStock,
} from '../traits';
import { ENEMY, PLAYER, RATING, RIFLE_STILL, STIM, TRAVEL } from '../tuning';
import { spawnEnemy } from './combat';
import { addStats, emit, inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import { spawnProps } from './props';
import { createProvingBay, resolveProvingBayCenter, setProvingMode } from './provingBay';
import { addFriction, maxHpFor } from './rating';
import { cancelActiveSkill, type EquippedItemsMap, getSkillLoadout, syncGrantedSkills } from './skills';
import {
  getPassiveSkillsState,
  type PassiveGrantItemLike,
  recomputePassiveUnlocks,
  resetPassiveTransientState,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from './survivalPassives';

const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];

interface EquipmentSnapshot {
  items: (unknown | null)[];
  lenses: (unknown | null)[];
  cues: (unknown | null)[];
  skillCounts: number[];
  level: number;
  passiveBonus: Stats;
}

const equipmentSnapshots = new WeakMap<object, EquipmentSnapshot>();

function collectExplicitPassives(sim: SimInternal): SurvivalPassiveId[] {
  const passiveState = getPassiveSkillsState(sim);
  const explicit: SurvivalPassiveId[] = [];
  for (const id of SURVIVAL_PASSIVE_IDS) {
    if (
      passiveState.sources[id].includes('debug') ||
      (passiveState.unlocked[id] && passiveState.sources[id].length === 0)
    ) {
      explicit.push(id);
    }
  }
  return explicit;
}

function recordEquipmentSnapshot(sim: SimInternal, passiveBonus: Stats): void {
  const eq = inventory(sim.world).equipped;
  const level = run(sim.world).level;
  let snap = equipmentSnapshots.get(sim.world);
  if (!snap) {
    snap = {
      items: new Array(ITEM_SLOTS.length).fill(null),
      lenses: new Array(ITEM_SLOTS.length).fill(null),
      cues: new Array(ITEM_SLOTS.length).fill(null),
      skillCounts: new Array(ITEM_SLOTS.length).fill(0),
      level,
      passiveBonus: { ...passiveBonus },
    };
    equipmentSnapshots.set(sim.world, snap);
  }
  for (let i = 0; i < ITEM_SLOTS.length; i++) {
    const slot = ITEM_SLOTS[i] as ItemSlot;
    const item = eq[slot];
    snap.items[i] = item ?? null;
    snap.lenses[i] = item?.sockets?.lens ?? null;
    snap.cues[i] = item?.sockets?.cue ?? null;
    snap.skillCounts[i] = item?.grantedSkills?.length ?? 0;
  }
  snap.level = level;
  snap.passiveBonus = { ...passiveBonus };
}

/** Returns true if equipped items, socketed gems, or granted-skill counts changed since last refresh. */
export function hasEquipmentChanged(sim: SimInternal): boolean {
  const snap = equipmentSnapshots.get(sim.world);
  if (!snap) return true;
  const eq = inventory(sim.world).equipped;
  for (let i = 0; i < ITEM_SLOTS.length; i++) {
    const slot = ITEM_SLOTS[i] as ItemSlot;
    const item = eq[slot];
    if (snap.items[i] !== (item ?? null)) return true;
    if (snap.lenses[i] !== (item?.sockets?.lens ?? null)) return true;
    if (snap.cues[i] !== (item?.sockets?.cue ?? null)) return true;
    if (snap.skillCounts[i] !== (item?.grantedSkills?.length ?? 0)) return true;
  }
  return false;
}

/** Updates survival passive unlocks when player level changes without resetting `sim.p.effects` or custom stats. */
export function syncPassivesForLevel(sim: SimInternal): void {
  const snap = equipmentSnapshots.get(sim.world);
  const level = run(sim.world).level;
  if (snap && snap.level === level) return;
  const passiveState = getPassiveSkillsState(sim);
  const eq = inventory(sim.world).equipped;
  const nextBonus = recomputePassiveUnlocks(passiveState, {
    equipped: eq as unknown as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>,
    level,
    explicit: collectExplicitPassives(sim),
  });
  const prevBonus = snap?.passiveBonus ?? {};
  for (const k of STAT_KEYS) {
    const delta = (nextBonus[k] ?? 0) - (prevBonus[k] ?? 0);
    if (delta !== 0) sim.p.stats[k] = (sim.p.stats[k] ?? 0) + delta;
  }
  if (snap) {
    snap.level = level;
    snap.passiveBonus = { ...nextBonus };
  }
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.energyMax = PLAYER.baseEnergy + (sim.p.stats.caffeine ?? 0);
  P.energy = Math.min(P.energy, P.energyMax);
  pe.set(Player, P);
  const h = must(pe.get(Health));
  const max = maxHpFor(level, sim.p.stats.retention ?? 0);
  if (max !== h.max) {
    const hp = h.hp > 0 ? Math.min(max, Math.max(1, h.hp)) : 0;
    pe.set(Health, { hp, max });
  }
}

/** Level of the enemies a scene spawns. */
export function sceneLevel(scene: SceneId, depth: number): number {
  if (scene === 'foundry') return ENEMY.levelFoundry;
  if (scene === 'stacks') return rounded(linear(ENEMY.levelStacksBase, ENEMY.levelStacksPerDepth, depth));
  return ENEMY.levelTenement;
}

/** Item level of hub restocks for a given cleared-sector count and best stacks depth. */
export function restockLevelFor(sectorsCleared: number, bestDepth: number): number {
  return Math.max(
    1,
    rounded(
      linear(
        linear(TRAVEL.restockBase, TRAVEL.restockPerSector, sectorsCleared),
        TRAVEL.restockPerDepth,
        bestDepth,
      ),
    ),
  );
}

/** Item level of hub restocks. */
export function restockLevel(sim: SimInternal): number {
  const r = run(sim.world);
  return restockLevelFor(r.sectorsCleared, r.bestDepth);
}

export function vendorStock(sim: SimInternal) {
  return must(sim.world.get(VendorStock), 'VendorStock');
}

/** Spawns the player entity if missing. */
export function ensurePlayer(sim: SimInternal): void {
  if (sim.player && sim.world.has(sim.player)) return;
  const x = sim.level.start.x;
  const z = sim.level.start.z;
  sim.player = sim.world.spawn(
    IsPlayer,
    Player,
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle: 0, prev: 0 }),
    Velocity,
    Body({ radius: PLAYER.radius }),
    Health({ hp: PLAYER.baseHp, max: PLAYER.baseHp }),
  );
}

/** Recomputes the stat sheet and derived player values from the equipment. */
export function refreshStats(sim: SimInternal): void {
  sim.statsDirty = false;
  const inv = inventory(sim.world);
  sim.p.stats = sheet(inv.equipped);
  const eq = inv.equipped;
  sim.p.cond = {
    elite: conditionalStats(eq, { targetElite: true }),
    staggered: conditionalStats(eq, { targetStaggered: true }),
    still: conditionalStats(eq, { weaponClass: 'rifle', stillSteps: RIFLE_STILL.fullSteps }),
    paint: conditionalStats(eq, { inPaint: true }),
    dodge: conditionalStats(eq, { stepsSinceDodge: 0 }),
  };
  // Frame conditions on the sheet: an open after-dodge window carries over to the new sheet.
  if (sim.p.dodgeBonus) addStats(sim.p.stats, sim.p.cond.dodge, 1);
  const passiveState = getPassiveSkillsState(sim);
  const passiveBonus = recomputePassiveUnlocks(passiveState, {
    equipped: eq as unknown as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>,
    level: run(sim.world).level,
    explicit: collectExplicitPassives(sim),
    targetStats: sim.p.stats,
  });
  syncGrantedSkills(getSkillLoadout(sim), eq as unknown as EquippedItemsMap);
  recordEquipmentSnapshot(sim, passiveBonus);
  sim.p.effects = new Set(itemEffects(inv.equipped));
  const weapon = inv.equipped.weapon;
  sim.p.hasWeapon = !!weapon;
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.weaponClass = weapon?.weaponClass ?? 'baton';
  P.energyMax = PLAYER.baseEnergy + (sim.p.stats.caffeine ?? 0);
  P.energy = Math.min(P.energy, P.energyMax);
  pe.set(Player, P);
  const h = must(pe.get(Health));
  const max = maxHpFor(run(sim.world).level, sim.p.stats.retention ?? 0);
  if (max !== h.max) {
    // Changing equipment never heals: health only drops when it would exceed the new maximum
    // (spec level-persistence "Equipping does not heal"; the older rulebook scenario
    // "Health rises with retention" contradicts it and is marked as an expected failure).
    const hp = h.hp > 0 ? Math.min(max, Math.max(1, h.hp)) : 0;
    pe.set(Health, { hp, max });
  }
}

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
export function enterLevel(sim: SimInternal, built: Level, scene: SceneId, depth: number): void {
  const world = sim.world;
  for (const e of world.query(Position)) if (e !== sim.player) e.destroy();
  sim.enemyExtra.clear();
  sim.projExtra.clear();
  sim.noPickup.clear();
  sim.brokenProps.clear();
  sim.pendingHits = [];
  sim.pendingExplosions = [];
  sim.guards = 0;
  sim.levelKills = 0;

  const r = run(world);
  const clockSeed = must(world.get(Clock)).seed;
  sim.provingBay =
    scene === 'hub' ? createProvingBay({ seed: clockSeed, center: resolveProvingBayCenter(built) }) : null;
  sim.level = built;
  sim.nav = buildNav(sim.level);
  invalidateFlow(sim.nav);
  sim.p.moveGoal = -1;
  sim.p.moveField = new Uint16Array(sim.level.w * sim.level.h);
  world.set(PaintGrid, { w: sim.level.w, h: sim.level.h, cells: new Uint8Array(sim.level.w * sim.level.h) });

  ensurePlayer(sim);
  const pe = must(sim.player);
  const { x, z } = sim.level.start;
  pe.set(Position, { x, z });
  pe.set(PrevPosition, { x, z });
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

  spawnProps(sim);
  const level = sceneLevel(scene, depth);
  const roomKind = new Map(sim.level.rooms.map((room) => [room.id, room.kind]));
  for (const s of sim.level.spawns) {
    const kind = roomKind.get(s.room);
    // ordinary enemies take their species' health; elites and the boss keep elite/boss health
    const species = s.species && !s.elite ? speciesById(s.species) : undefined;
    spawnEnemy(sim, s.kind, s.x, s.z, {
      hpMult: species?.hpMult,
      pack: s.pack,
      elite: s.elite,
      level,
      guard: kind === 'elite' || kind === 'boss',
      angle: sim.rng.spawn.range(-Math.PI, Math.PI),
    });
  }

  r.scene = scene;
  r.depth = depth;
  r.nearStation = '';
  r.nearStationIndex = -1;
  r.exitOpen = scene !== 'hub' && sim.guards === 0;
  if (scene === 'stacks') r.bestDepth = Math.max(r.bestDepth, depth);
  world.set(Run, r);

  sim.events.unshift({ type: 'level', scene, depth });
  sim.traveled = true;
  cancelActiveSkill(getSkillLoadout(sim));
  if (r.exitOpen) emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });

  if (scene === 'hub') {
    const inv = inventory(world);
    restock(sim.rng.loot, vendorStock(sim), inv, { level: restockLevel(sim), deaths: r.deaths });
    inv.stims = Math.max(inv.stims, STIM.minAfterHub);
    resetPassiveTransientState(getPassiveSkillsState(sim));
    refreshStats(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: h.max, max: h.max });
  }
}

/** Leaving a sector: Friction for an empty one, sectorsCleared through the exit. */
function leaveSector(sim: SimInternal, viaExit: boolean): void {
  const r = run(sim.world);
  if (!SECTORS.includes(r.scene)) return;
  if (sim.levelKills === 0) addFriction(sim, RATING.emptySectorFriction, 'unscripted_exit');
  if (viaExit) {
    const r2 = run(sim.world);
    r2.sectorsCleared++;
    sim.world.set(Run, r2);
  }
}

/** Hub installment index (0..4) reached by the player, passed as hub `depth`. */
export function hubInstallment(r: { sectorsCleared: number; bestDepth: number }): number {
  return Math.min(4, Math.max(r.sectorsCleared, r.bestDepth));
}

/** Where a sector's open exit leads. */
export function nextStop(scene: SceneId, depth: number): { scene: SceneId; depth: number } {
  if (scene === 'tenement') return { scene: 'foundry', depth: 0 };
  if (scene === 'stacks') return { scene: 'stacks', depth: depth + 1 };
  return { scene: 'hub', depth: 0 };
}

function exitTravel(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.scene === 'hub' || !r.exitOpen || r.nearStation !== 'exit') return false;
  const to = nextStop(r.scene, r.depth);
  leaveSector(sim, true);
  const nextDepth = to.scene === 'hub' ? hubInstallment(run(sim.world)) : to.depth;
  loadLevel(sim, to.scene, nextDepth);
  return true;
}

/** Validates and performs a travel command. */
export function travel(sim: SimInternal, to: SceneId, depth?: number): boolean {
  const r = run(sim.world);
  if (r.flow !== 'playing') return false;
  if (to === 'hub') {
    if (r.scene === 'hub') return false;
    leaveSector(sim, false);
    loadLevel(sim, 'hub', hubInstallment(run(sim.world)));
    return true;
  }
  if (r.scene === 'hub') {
    if (r.nearStation !== 'gate' || !SECTORS.includes(to)) return false;
    loadLevel(sim, to, to === 'stacks' ? Math.max(1, depth ?? 1) : 0);
    return true;
  }
  const n = nextStop(r.scene, r.depth);
  if (n.scene === to) return exitTravel(sim);
  return false;
}

/** Command respawn: back to the hub with full health, a fifth of the Scrip gone. */
export function respawn(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (r.flow !== 'dead') return false;
  r.deaths++;
  r.flow = 'playing';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  const inv = inventory(sim.world);
  inv.currencies.scrip -= Math.floor(inv.currencies.scrip * TRAVEL.respawnScripLoss);
  const pe = must(sim.player);
  const P = must(pe.get(Player));
  P.state = 'idle';
  P.stateSteps = 0;
  P.energy = P.energyMax;
  P.staticDebt = 0;
  pe.set(Player, P);
  const h = must(pe.get(Health));
  pe.set(Health, { hp: h.max, max: h.max });
  resetPassiveTransientState(getPassiveSkillsState(sim));
  cancelActiveSkill(getSkillLoadout(sim));
  loadLevel(sim, 'hub', hubInstallment(run(sim.world)));
  return true;
}

/** Station proximity: nearest station within range. */
export function updateNear(sim: SimInternal): void {
  const r = run(sim.world);
  let kind: typeof r.nearStation = '';
  let index = -1;
  const pe = sim.player;
  if (pe) {
    const p = must(pe.get(Position));
    let best: number = PLAYER.stationRange;
    sim.level.stations.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d <= best) {
        best = d;
        kind = s.kind;
        index = i;
      }
    });
  }
  if (kind !== r.nearStation || index !== r.nearStationIndex) {
    r.nearStation = kind;
    r.nearStationIndex = index;
    sim.world.set(Run, r);
  }
}

/** Interact: the open exit leads onward. Vendors are opened by the HUD. */
export function interactStep(sim: SimInternal, actions: Actions): void {
  if (!actions.interact) return;
  updateNear(sim);
  exitTravel(sim);
}

/** Commands the economy does not own. Returns true when handled here. */
export function simCommand(sim: SimInternal, cmd: Command): boolean {
  switch (cmd.type) {
    case 'useStim': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe || run(sim.world).flow !== 'playing') return true;
      if (inv.stims <= 0) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'No stimpacks remaining.' });
        return true;
      }
      const h = must(pe.get(Health));
      if (h.hp <= 0) return true;
      if (h.hp >= h.max) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Integrity already at 100%.' });
        return true;
      }
      inv.stims--;
      const totalHeal = h.max * STIM.healShare;
      const instantHeal = totalHeal * 0.35;
      pe.set(Health, { hp: Math.min(h.max, h.hp + instantHeal), max: h.max });
      sim.p.stimSteps = STIM.steps;
      sim.p.stimPerStep = (totalHeal - instantHeal) / STIM.steps;
      emit(sim, { type: 'stim' });
      return true;
    }
    case 'drop': {
      const inv = inventory(sim.world);
      const pe = sim.player;
      if (!pe) return true;
      const existing = inv.items.find((it) => it.id === cmd.itemId);
      if (existing?.locked === true) {
        emit(sim, { type: 'bark', speaker: 'K-04', line: 'Item is locked — unlock before dropping.' });
        return true;
      }
      const item = removeItem(inv, cmd.itemId);
      if (!item) return true;
      const p = must(pe.get(Position));
      const [e] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
      if (e) sim.noPickup.add(e);
      return true;
    }
    case 'travel':
      travel(sim, cmd.to, cmd.depth);
      return true;
    case 'respawn':
      respawn(sim);
      return true;
    case 'proving_mode':
      if (sim.provingBay) {
        setProvingMode(sim.provingBay, cmd.mode, sim.events);
      }
      return true;
    default:
      return false;
  }
}
