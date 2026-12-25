/**
 * Pure simulation enemy level variance (`-2..+2` non-boss, `+3` boss),
 * live relative level-delta combat/XP modifiers, threat classification,
 * and deterministic 2D nameplate de-overlap helper.
 *
 * Invariant (`frozenAtSpawn: true`): an enemy's `spawnLevel` is frozen when
 * spawned and NEVER changes when the player levels up mid-zone; live combat
 * and XP payouts instead recompute `delta = enemySpawnLevel - playerCurrentLevel`.
 *
 * Pure TypeScript: zero renderer imports, zero DOM access, zero ambient RNG,
 * and zero wall-clock timers.
 */

import { round3 } from '../math/rounding';

export const ENEMY_LEVEL_DELTA_MIN = -2;
export const ENEMY_LEVEL_DELTA_MAX = 2;
export const BOSS_LEVEL_DELTA = 3;

export type EnemyLevelRole = 'swarm' | 'common' | 'core' | 'heavy' | 'elite' | 'boss';

export type ThreatBandColor = 'below' | 'even' | 'elevated' | 'danger';

export const THREAT_BAND_HEX: Readonly<Record<ThreatBandColor, string>> = Object.freeze({
  below: '#8C96A4',
  even: '#F5F5F7',
  elevated: '#FFB347',
  danger: '#FF2442',
});

export interface RelativeThreatClassification {
  readonly threatBand: ThreatBandColor;
  readonly threatHex: string;
  readonly delta: number;
}

export interface LevelDeltaCombatModifiers {
  readonly delta: number;
  readonly damageTakenMult: number;
  readonly xpMult: number;
  readonly threatBand: ThreatBandColor;
  readonly threatHex: string;
}

export interface RollEnemySpawnLevelInput {
  readonly seed: number;
  readonly zoneId: string | number;
  readonly floorIndex: number;
  readonly enemyId: string | number;
  readonly characterLevel: number;
  readonly role: EnemyLevelRole;
}

export interface RollEnemySpawnLevelResult {
  readonly level: number;
  readonly delta: number;
  readonly frozenAtSpawn: true;
  readonly threatBand: ThreatBandColor;
  readonly threatHex: string;
  readonly hpMult: number;
  readonly damageMult: number;
  readonly xpMult: number;
}

export interface NameplateBox {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly priority: number;
}

interface RoleDeltaEntry {
  readonly delta: number;
  readonly weight: number;
}

const ROLE_DELTA_TABLES: Readonly<Record<EnemyLevelRole, readonly RoleDeltaEntry[]>> = {
  swarm: [
    { delta: -2, weight: 30 },
    { delta: -1, weight: 35 },
    { delta: 0, weight: 25 },
    { delta: 1, weight: 10 },
  ],
  common: [
    { delta: -2, weight: 20 },
    { delta: -1, weight: 30 },
    { delta: 0, weight: 35 },
    { delta: 1, weight: 15 },
  ],
  core: [
    { delta: -1, weight: 25 },
    { delta: 0, weight: 50 },
    { delta: 1, weight: 25 },
  ],
  heavy: [
    { delta: -1, weight: 15 },
    { delta: 0, weight: 45 },
    { delta: 1, weight: 40 },
  ],
  elite: [
    { delta: 1, weight: 60 },
    { delta: 2, weight: 40 },
  ],
  boss: [{ delta: BOSS_LEVEL_DELTA, weight: 100 }],
};

const DAMAGE_TAKEN_MULT_MIN_DELTA = -3;
const DAMAGE_TAKEN_MULT_MAX_DELTA = 4;
const DAMAGE_TAKEN_MULTS: readonly number[] = [
  1.2, // <= -3
  1.14, // -2
  1.07, // -1
  1.0, // 0
  0.93, // +1
  0.86, // +2
  0.8, // +3 (Boss at spawn)
  0.72, // >= +4
];

const XP_MULT_MIN_DELTA = -4;
const XP_MULT_MAX_DELTA = 4;
const XP_MULTS: readonly number[] = [
  0.35, // <= -4
  0.55, // -3
  0.72, // -2
  0.86, // -1
  1.0, // 0
  1.14, // +1
  1.28, // +2
  1.45, // +3 (Boss at spawn)
  1.55, // >= +4
];

const NAMEPLATE_VERTICAL_GAP_PX = 2;

function normalizePositiveInt(value: number, fallback = 1): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function mixInt(hash: number, value: number): number {
  const v = Number.isFinite(value) ? value | 0 : 0;
  let h = hash ^ (v & 0xff);
  h = Math.imul(h, 0x01000193);
  h ^= (v >>> 8) & 0xff;
  h = Math.imul(h, 0x01000193);
  h ^= (v >>> 16) & 0xff;
  h = Math.imul(h, 0x01000193);
  h ^= (v >>> 24) & 0xff;
  return Math.imul(h, 0x01000193);
}

function mixField(hash: number, value: string | number): number {
  if (typeof value === 'number') {
    return mixInt(mixInt(hash, 1), value);
  }
  let h = mixInt(hash, 2);
  h = mixInt(h, value.length);
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h;
}

/** Deterministic 32-bit FNV-1a + Murmur avalanche over spawn coordinates. */
function hashSpawnCoordinates(
  seed: number,
  zoneId: string | number,
  floorIndex: number,
  enemyId: string | number,
): number {
  let h = 0x811c9dc5;
  h = mixInt(h, seed);
  h = mixField(h, zoneId);
  h = mixInt(h, floorIndex);
  h = mixField(h, enemyId);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function pickWeightedDelta(hash: number, role: EnemyLevelRole): number {
  if (role === 'boss') {
    return BOSS_LEVEL_DELTA;
  }
  const table = ROLE_DELTA_TABLES[role];
  let totalWeight = 0;
  for (const entry of table) totalWeight += entry.weight;
  let roll = totalWeight > 0 ? hash % totalWeight : 0;
  let selected = table[table.length - 1]?.delta ?? 0;
  for (const entry of table) {
    if (roll < entry.weight) {
      selected = entry.delta;
      break;
    }
    roll -= entry.weight;
  }
  return Math.max(ENEMY_LEVEL_DELTA_MIN, Math.min(ENEMY_LEVEL_DELTA_MAX, selected));
}

/**
 * Classifies an enemy level relative to K-04's level into a discrete threat band & hex color.
 * Any `delta >= 2` (including `+3` Bosses) maps to `'danger'` (`#FF2442`).
 */
export function classifyRelativeThreat(
  enemyLevel: number,
  characterLevel: number,
): RelativeThreatClassification {
  const eLevel = normalizePositiveInt(enemyLevel, 1);
  const cLevel = normalizePositiveInt(characterLevel, 1);
  const delta = eLevel - cLevel;

  let threatBand: ThreatBandColor;
  if (delta <= -1) {
    threatBand = 'below';
  } else if (delta === 0) {
    threatBand = 'even';
  } else if (delta === 1) {
    threatBand = 'elevated';
  } else {
    threatBand = 'danger';
  }

  return {
    threatBand,
    threatHex: THREAT_BAND_HEX[threatBand],
    delta,
  };
}

/**
 * Computes live combat & XP multipliers from `delta = enemySpawnLevel - playerCurrentLevel`.
 * Because `enemySpawnLevel` is frozen at spawn (`frozenAtSpawn: true`), mid-zone player
 * level-ups shift `delta` by `-1` per level gained, increasing `damageTakenMult` and reducing `xpMult`.
 */
export function computeLevelDeltaCombatModifiers(
  enemySpawnLevel: number,
  playerCurrentLevel: number,
): LevelDeltaCombatModifiers {
  const threat = classifyRelativeThreat(enemySpawnLevel, playerCurrentLevel);
  const dmgIdx =
    clampInt(threat.delta, DAMAGE_TAKEN_MULT_MIN_DELTA, DAMAGE_TAKEN_MULT_MAX_DELTA) -
    DAMAGE_TAKEN_MULT_MIN_DELTA;
  const xpIdx = clampInt(threat.delta, XP_MULT_MIN_DELTA, XP_MULT_MAX_DELTA) - XP_MULT_MIN_DELTA;

  return {
    delta: threat.delta,
    damageTakenMult: DAMAGE_TAKEN_MULTS[dmgIdx] ?? 1.0,
    xpMult: XP_MULTS[xpIdx] ?? 1.0,
    threatBand: threat.threatBand,
    threatHex: threat.threatHex,
  };
}

/** Spawn batches need only the level. Avoid computing unused threat, XP and combat modifiers. */
export function rollSpawnLevel(input: RollEnemySpawnLevelInput): number {
  const charLevel = normalizePositiveInt(input.characterLevel, 1);
  const floorIndex = normalizePositiveInt(input.floorIndex, 1);
  const hash = hashSpawnCoordinates(input.seed, input.zoneId, floorIndex, input.enemyId);
  const rolledDelta = pickWeightedDelta(hash, input.role);
  return Math.max(1, charLevel + rolledDelta);
}

/**
 * Deterministically rolls an enemy's frozen spawn level (`[-2, +2]` for non-boss roles
 * clamped `>= 1`; strictly `characterLevel + 3` for `role === 'boss'`) along with coherent
 * spawn multipliers. The returned `level` is frozen at spawn (`frozenAtSpawn: true`) and
 * never changes if the player levels up mid-zone.
 */
export function rollEnemySpawnLevel(input: RollEnemySpawnLevelInput): RollEnemySpawnLevelResult {
  const charLevel = normalizePositiveInt(input.characterLevel, 1);
  const level = rollSpawnLevel(input);
  const modifiers = computeLevelDeltaCombatModifiers(level, charLevel);

  const hpMult = round3(1.16 ** modifiers.delta);
  const damageMult = round3(1.11 ** modifiers.delta);

  return {
    level,
    delta: modifiers.delta,
    frozenAtSpawn: true,
    threatBand: modifiers.threatBand,
    threatHex: modifiers.threatHex,
    hpMult,
    damageMult,
    xpMult: modifiers.xpMult,
  };
}

export interface MutableNameplateBox {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  priority: number;
}

function compareNameplateBoxes(a: NameplateBox, b: NameplateBox): number {
  if (b.priority !== a.priority) return b.priority - a.priority;
  if (a.y !== b.y) return a.y - b.y;
  if (a.x !== b.x) return a.x - b.x;
  return a.id - b.id;
}

/**
 * In-place, zero-allocation variant of `deoverlapNameplates`: writes the priority-sorted,
 * vertically separated visible boxes directly into `out` (reusing existing elements in `out`).
 */
export function deoverlapNameplatesInto(
  boxes: readonly NameplateBox[],
  maxVisible = 12,
  out: MutableNameplateBox[] = [],
  pool: MutableNameplateBox[] = [],
): MutableNameplateBox[] {
  const cap = Number.isFinite(maxVisible) ? Math.max(0, Math.floor(maxVisible)) : 12;
  out.length = 0;
  if (cap === 0 || boxes.length === 0) return out;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!b) continue;
    let slot = pool[i];
    const x = Number.isFinite(b.x) ? b.x : 0;
    const y = Number.isFinite(b.y) ? b.y : 0;
    const w = Number.isFinite(b.w) ? Math.max(0, b.w) : 0;
    const h = Number.isFinite(b.h) ? Math.max(0, b.h) : 0;
    const priority = Number.isFinite(b.priority) ? b.priority : 0;
    if (!slot) {
      slot = { id: b.id, x, y, w, h, priority };
      pool[i] = slot;
    } else {
      slot.id = b.id;
      slot.x = x;
      slot.y = y;
      slot.w = w;
      slot.h = h;
      slot.priority = priority;
    }
    out.push(slot);
  }

  out.sort(compareNameplateBoxes);
  if (out.length > cap) out.length = cap;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < out.length; i++) {
      const cur = out[i];
      if (!cur) continue;
      for (let k = 0; k < i; k++) {
        const other = out[k];
        if (!other) continue;
        const horizOverlap = cur.x < other.x + other.w && cur.x + cur.w > other.x;
        if (!horizOverlap) continue;
        const vertOverlap = cur.y < other.y + other.h && cur.y + cur.h > other.y;
        if (!vertOverlap) continue;

        if (pass === 0) {
          const curCenter = cur.y + cur.h * 0.5;
          const otherCenter = other.y + other.h * 0.5;
          cur.y =
            curCenter > otherCenter
              ? other.y + other.h + NAMEPLATE_VERTICAL_GAP_PX
              : other.y - cur.h - NAMEPLATE_VERTICAL_GAP_PX;
        } else {
          cur.y = other.y - cur.h - NAMEPLATE_VERTICAL_GAP_PX;
          k = -1;
        }
      }
    }
  }

  return out;
}

/**
 * Deterministically sorts nameplate boxes by descending priority, caps to `maxVisible`,
 * and runs a 2-pass vertical AABB separation so overlapping labels stack cleanly without chaos.
 * When `out` is supplied, writes in-place without allocating new arrays or box objects.
 */
export function deoverlapNameplates(
  boxes: readonly NameplateBox[],
  maxVisible = 12,
  out?: MutableNameplateBox[],
  pool?: MutableNameplateBox[],
): NameplateBox[] {
  if (out) return deoverlapNameplatesInto(boxes, maxVisible, out, pool);
  return deoverlapNameplatesInto(boxes, maxVisible, [], []);
}
