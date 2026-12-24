/**
 * The locked store and the rigged offer of a floor (`level/pointsOfInterest.ts` places them).
 * A store opens when its guards are dead. An offer costs Friction and wakes an ambush that is not on the
 * floor before, so walking past it changes nothing. Each pays once per run of its Zone.
 */
import type { Entity } from 'koota';
import { speciesById } from '../enemies/tilesets';
import { addItem, capTierForLevel, generateItem, type Item, type Tier } from '../items';
import type { Level, PointOfInterest } from '../level';
import { isAmbush } from '../level/pointsOfInterest';
import { POINT } from '../level/pointsOfInterest.data';
import { lineOfSight } from '../level/spawnSafety';
import { createRng, deriveSeed } from '../rng';
import type { Sim } from '../sim';
import { Enemy, Health, Player, Position, Run } from '../traits';
import { campaignEnemyLevel, isCampaignContainerPaid, payCampaignContainer } from './campaignXp';
import { spawnEnemy, wakePack } from './combat';
import { setSpecies } from './enemies/species';
import { emit, inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import { addFriction } from './rating';
import { setSupportRole } from './supportRoles';

/** How strong the enemies of this floor are. */
interface FloorStrength {
  readonly level: number;
  readonly hpMult?: number;
  readonly damageMult?: number;
}

interface PointState {
  /** The state is valid while this level is loaded. */
  readonly level: Level;
  readonly spec: PointOfInterest;
  readonly strength: FloorStrength;
  readonly guards: readonly Entity[];
  /** What an offer shows. Rolled in the first step, at the level the character then has. */
  item: Item | null;
  seen: boolean;
  used: boolean;
}

export interface ObservedPoint {
  readonly kind: PointOfInterest['kind'];
  readonly x: number;
  readonly z: number;
  readonly seen: boolean;
  readonly used: boolean;
  /** The player stands close enough to take the offer or read the store. */
  readonly near: boolean;
  /** Living guards of a closed store. */
  readonly guards: readonly { readonly id: number; readonly x: number; readonly z: number }[];
  readonly item: Item | null;
  /** Size of the ambush an offer triggers. */
  readonly ambush: number;
  readonly friction: number;
}

type SimWithPoint = Sim & { point?: PointState };

function active(sim: Sim): PointState | null {
  const point = (sim as SimWithPoint).point;
  return point && point.level === sim.level ? point : null;
}

const isAlive = (sim: Sim, e: Entity): boolean =>
  sim.world.has(e) && e.has(Enemy) && (e.get(Health)?.hp ?? 0) > 0;

/** An item of the Zone's level and the highest rarity the character may find, at most rare. */
function rollItem(sim: SimInternal, spec: PointOfInterest, zoneLevel: number): Item {
  const rng = createRng(deriveSeed(sim.level.seed, `point-item:${spec.prop}`));
  const tier = capTierForLevel(POINT.maxTier as Tier, run(sim.world).level);
  return generateItem(rng, inventory(sim.world), { level: zoneLevel, tier });
}

const zoneLevelOf = (sim: SimInternal, strength: FloorStrength): number =>
  campaignEnemyLevel(sim)?.level ?? strength.level;

/** Sets up the point of a floor that was just entered. */
export function beginPoint(sim: SimInternal, strength: FloorStrength): void {
  const s = sim as SimInternal & SimWithPoint;
  const spec = sim.level.point;
  if (!spec) {
    s.point = undefined;
    return;
  }
  const used = isCampaignContainerPaid(sim, spec.prop);
  const store = spec.kind === 'store';
  s.point = {
    level: sim.level,
    spec,
    strength,
    guards: store ? [...sim.world.query(Enemy)].filter((e) => e.get(Enemy)?.pack === spec.pack) : [],
    item: null,
    seen: used,
    used,
  };
}

function openStore(sim: SimInternal, point: PointState): void {
  const { spec } = point;
  point.used = true;
  if (!payCampaignContainer(sim, spec.prop)) return;
  const item = rollItem(sim, spec, zoneLevelOf(sim, point.strength));
  spawnDrops(sim, spec.x, spec.z, [
    { what: 'item', amount: 1, tier: item.tier, item },
    { what: 'stim', amount: 1, tier: 0, item: null },
  ]);
}

function springAmbush(sim: SimInternal, { spec, strength }: PointState): void {
  for (const s of sim.level.spawns) {
    if (!isAmbush(sim.level, s)) continue;
    const species = s.species && !s.elite ? speciesById(s.species) : undefined;
    const e = spawnEnemy(sim, s.kind, s.x, s.z, {
      hpMult: (species?.hpMult ?? 1) * (strength.hpMult ?? 1),
      damageMult: strength.damageMult,
      pack: s.pack,
      elite: s.elite,
      level: strength.level,
      angle: Math.atan2(spec.x - s.x, spec.z - s.z),
    });
    setSpecies(sim, e, s.species);
    if (s.support) setSupportRole(sim, e, s.support);
  }
  // One pack was announced, so this one does not call its neighbours.
  wakePack(sim, spec.pack, 1);
}

function takeOffer(sim: SimInternal, point: PointState, item: Item): void {
  if (!addItem(inventory(sim.world), item)) {
    emit(sim, { type: 'bark', speaker: 'K-04', line: 'Inventory full — cannot pick up gear.' });
    return;
  }
  const { spec } = point;
  point.used = true;
  payCampaignContainer(sim, spec.prop);
  emit(sim, { type: 'pickup', what: 'item', amount: 1, item, x: spec.x, z: spec.z });
  const r = run(sim.world);
  r.fellFor++;
  sim.world.set(Run, r);
  addFriction(sim, POINT.friction, 'rigged offer');
  springAmbush(sim, point);
}

/** Once per step. True when the interact key was meant for the offer. */
export function pointStep(sim: SimInternal, interactPressed: boolean): boolean {
  const point = active(sim);
  const pe = sim.player;
  if (!point || !pe) return false;
  const { spec } = point;
  const at = must(pe.get(Position));
  const d = Math.hypot(at.x - spec.x, at.z - spec.z);
  if (!point.seen) point.seen = d <= POINT.discover || (d <= POINT.sight && lineOfSight(sim.level, at, spec));
  if (point.used) return false;
  if (spec.kind === 'store') {
    if (!point.guards.some((e) => isAlive(sim, e))) openStore(sim, point);
    return false;
  }
  point.item ??= rollItem(sim, spec, zoneLevelOf(sim, point.strength));
  const r = run(sim.world);
  if (!interactPressed || d > POINT.reach || r.flow !== 'playing') return false;
  if (must(pe.get(Player)).state === 'dead' || (r.nearStation === 'exit' && r.exitOpen)) return false;
  takeOffer(sim, point, point.item);
  return true;
}

export function readPoint(sim: Sim): ObservedPoint | null {
  const point = active(sim);
  if (!point) return null;
  const { spec, seen, used, item } = point;
  const at = (sim as SimInternal).player?.get(Position);
  return {
    kind: spec.kind,
    x: spec.x,
    z: spec.z,
    seen,
    used,
    near: !!at && Math.hypot(at.x - spec.x, at.z - spec.z) <= POINT.reach,
    guards: used
      ? []
      : point.guards.filter((e) => isAlive(sim, e)).map((e) => ({ id: Number(e), ...must(e.get(Position)) })),
    item: used ? null : item,
    ambush: spec.kind === 'offer' ? sim.level.spawns.filter((s) => isAmbush(sim.level, s)).length : 0,
    friction: POINT.friction,
  };
}
