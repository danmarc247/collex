/**
 * Review scene setup helpers: light-wall / operator / idle-pack vantage points,
 * item-text & sector-relic packs, and the finale-silence review jump.
 */

import { resolveTileset } from '../../shared/tilesets';
import { createRng, worldToHex } from '../../sim/core';
import {
  addItem,
  BASE_BY_ID,
  equip,
  generateItem,
  generateTier6ParadoxItem,
  type InventoryState,
  SIGNATURE_RELICS,
} from '../../sim/items';
import { roomAt } from '../../sim/level';
import { observeWorld } from '../../sim/observations';
import { addFriction, enterFinale, FINALE, finaleRuntime, type SimInternal } from '../../sim/systems';
import { type Command, noActions } from '../../sim/world/actions';
import { lineOfSight, walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import { localSession } from '../contracts/simTransport';
import { resolveLightWalls } from '../view/level/stations/lightWall';

export type Spot = { x: number; z: number };

// --- Light wall vantage ---

/** In front of the first light wall, on the floor of its room. */
export function spotBeforeLightWall(sim: Sim): Spot {
  const { level, nav } = sim;
  const wall = resolveLightWalls(level, resolveTileset(level).id)[0];
  if (!wall) throw Error('Missing review light wall');
  for (let d = wall.toFloor + 3; d > wall.toFloor; d -= 0.25) {
    const at = { x: wall.x + wall.nx * d, z: wall.z + wall.nz * d };
    const { col, row } = worldToHex(at.x, at.z);
    if (nav.walk[row * nav.w + col]) return at;
  }
  throw Error('Missing review place');
}

// --- Operator vantage ---

/** In front of the shop, far enough that its operator goes on working, in metres. */
const OPERATOR_WATCH = { ahead: 6.5, side: 1.5 } as const;

export function spotBeforeOperator(sim: Sim): Spot {
  const shop = sim.level.stations.find((s) => s.kind === 'merchant');
  if (!shop) throw Error('Missing review station');
  const a = (shop.rot * Math.PI) / 2;
  const at = {
    x: shop.x + Math.sin(a) * OPERATOR_WATCH.ahead + Math.cos(a) * OPERATOR_WATCH.side,
    z: shop.z + Math.cos(a) * OPERATOR_WATCH.ahead - Math.sin(a) * OPERATOR_WATCH.side,
  };
  if (!walkable(sim.nav, at.x, at.z)) throw Error('Missing review place');
  return at;
}

// --- Idle pack vantage ---

/** Far enough that the pack goes on strolling, and near enough to watch it, in metres. */
const PACK_WATCH = 12.5;

/** A spot from which most of a sleeping pack can be watched without waking anybody. */
export function spotBeforeIdlePack(sim: Sim): Spot {
  const all = observeWorld(sim).enemies.map((e) => ({ at: e.position, pack: e.enemy.pack }));
  let best: Spot | null = null;
  let most = 1;
  for (const { at, pack } of all) {
    if (roomAt(sim.level.rooms, at.x, at.z)?.kind !== 'combat') continue;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const spot = { x: at.x + PACK_WATCH * Math.cos(a), z: at.z + PACK_WATCH * Math.sin(a) };
      if (!walkable(sim.nav, spot.x, spot.z)) continue;
      if (all.some((o) => Math.hypot(o.at.x - spot.x, o.at.z - spot.z) < PACK_WATCH - 0.01)) continue;
      const seen = all.filter(
        (o) =>
          o.pack === pack &&
          Math.hypot(o.at.x - spot.x, o.at.z - spot.z) < PACK_WATCH + 4 &&
          lineOfSight(sim.nav, sim.level, o.at.x, o.at.z, spot.x, spot.z),
      ).length;
      if (seen > most) {
        most = seen;
        best = spot;
      }
    }
  }
  if (!best) throw Error('Missing review pack');
  return best;
}

// --- Gear & item texts ---

const PARADOX = [
  ['weapon', 'overcapped_singularity'],
  ['weapon', 'unbounded_impact'],
  ['boots', 'redacted_velocity'],
  ['chest', 'redacted_plating'],
] as const;
const RESIST = ['resist_burn', 'resist_poison', 'resist_shock'] as const;

/** The bag holds one item per text to read: four paradox affixes and the three resistances. */
export function packItemTexts(inv: InventoryState, seed: number, level: number): void {
  const rng = createRng(seed);
  for (const [kind, guaranteedParadoxId] of PARADOX) {
    const made = generateTier6ParadoxItem(rng, inv, { kind, level, friction: 60, guaranteedParadoxId });
    if (made.ok) addItem(inv, made.item);
  }
  for (const id of RESIST) {
    let item = generateItem(rng, inv, { kind: 'chest', tier: 3, level });
    for (let n = 0; n < 500 && !item.affixes.some((a) => a.id === id); n++)
      item = generateItem(rng, inv, { kind: id === 'resist_shock' ? 'boots' : 'chest', tier: 3, level });
    if (!item.affixes.some((a) => a.id === id)) throw Error(id);
    addItem(inv, item);
  }
}

// --- Sector relics ---

/** The bag holds the nine relics of Sectors II to IV; the first one for each armour slot is worn. */
export function packSectorRelics(inv: InventoryState, seed: number, level: number): void {
  const rng = createRng(seed);
  const worn = new Set<string>(['weapon']);
  for (const relic of SIGNATURE_RELICS.slice(6, 15)) {
    const kind = BASE_BY_ID.get(relic.base)?.kind;
    if (!kind) throw Error(relic.base);
    const item = generateItem(rng, inv, { kind, tier: 4, level, relic });
    addItem(inv, item);
    if (worn.has(kind)) continue;
    worn.add(kind);
    equip(inv, item.id);
  }
}

/** A group to hit, throw and pull together, and drones whose shots meet ice and stims. */
export const RELIC_REVIEW_FIGHT: readonly Command[] = [
  { type: 'clear_enemies' },
  { type: 'god_mode', on: true },
  { type: 'spawn_enemy', kind: 'standin', count: 14, radius: 5 },
  { type: 'spawn_enemy', kind: 'drone', count: 3, radius: 7 },
];

// --- Finale silence review jump ---

/** Steps of stillness before Silence begins in the review jump (2 s at 60 Hz). */
export const FINALE_SILENCE_LEAD_STEPS = 120;

/**
 * Review jump `finale-silence` (Collex-hz0g): enters `wet_room_finale` in the Ensemble phase
 * with level 30, friction 40, god mode on, and `still` 2 s shy of Silence so standing still
 * walks cleanly through all four Silence beats (steps 0, 240, 360, 480).
 */
export function prepareFinaleSilenceReview(sim: Sim): void {
  const s = sim as SimInternal;
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [
      { type: 'god_mode', on: true },
      { type: 'level_up', levels: FINALE.gateLevel - 1 },
      { type: 'full_heal' },
    ],
  });
  addFriction(s, 40, 'review');
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
  const rt = finaleRuntime(sim);
  if (!rt) throw Error('Missing finale runtime for finale-silence review');
  rt.finale.still = FINALE.silenceAfterSteps - FINALE_SILENCE_LEAD_STEPS;
}
