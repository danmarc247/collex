/**
 * Pure simulation enemy `-2..+2` level variance, relative threat classification,
 * and deterministic 2D nameplate de-overlap helper.
 *
 * Pure TypeScript: zero renderer imports, zero DOM access, zero ambient RNG,
 * and zero wall-clock timers.
 */

export const ENEMY_LEVEL_DELTA_MIN = -2;
export const ENEMY_LEVEL_DELTA_MAX = 2;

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
  boss: [{ delta: 2, weight: 100 }],
};

const NAMEPLATE_VERTICAL_GAP_PX = 2;

function normalizePositiveInt(value: number, fallback = 1): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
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

/** Classifies an enemy level relative to K-04's level into a discrete threat band & hex color. */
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
 * Deterministically rolls an enemy's spawn level within `[-2, +2]` of `characterLevel`,
 * weighted by enemy role and clamped to `>= 1`, along with coherent stat multipliers.
 */
export function rollEnemySpawnLevel(input: RollEnemySpawnLevelInput): RollEnemySpawnLevelResult {
  const charLevel = normalizePositiveInt(input.characterLevel, 1);
  const floorIndex = normalizePositiveInt(input.floorIndex, 1);
  const hash = hashSpawnCoordinates(input.seed, input.zoneId, floorIndex, input.enemyId);
  const rolledDelta = pickWeightedDelta(hash, input.role);
  const level = Math.max(1, charLevel + rolledDelta);
  const threat = classifyRelativeThreat(level, charLevel);

  const hpMult = round3(1.16 ** threat.delta);
  const damageMult = round3(1.11 ** threat.delta);
  const xpMult = round3(1.14 ** threat.delta);

  return {
    level,
    delta: threat.delta,
    threatBand: threat.threatBand,
    threatHex: threat.threatHex,
    hpMult,
    damageMult,
    xpMult,
  };
}

/**
 * Deterministically sorts nameplate boxes by descending priority, caps to `maxVisible`,
 * and runs a 2-pass vertical AABB separation so overlapping labels stack cleanly without chaos.
 */
export function deoverlapNameplates(boxes: readonly NameplateBox[], maxVisible = 12): NameplateBox[] {
  const cap = Number.isFinite(maxVisible) ? Math.max(0, Math.floor(maxVisible)) : 12;
  if (cap === 0 || boxes.length === 0) return [];

  const sorted = boxes
    .map((b) => ({
      id: b.id,
      x: Number.isFinite(b.x) ? b.x : 0,
      y: Number.isFinite(b.y) ? b.y : 0,
      w: Number.isFinite(b.w) ? Math.max(0, b.w) : 0,
      h: Number.isFinite(b.h) ? Math.max(0, b.h) : 0,
      priority: Number.isFinite(b.priority) ? b.priority : 0,
    }))
    .sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (a.y !== b.y) return a.y - b.y;
      if (a.x !== b.x) return a.x - b.x;
      return a.id - b.id;
    });

  const selected = sorted.slice(0, cap);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < selected.length; i++) {
      const cur = selected[i];
      if (!cur) continue;
      for (let k = 0; k < i; k++) {
        const other = selected[k];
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

  return selected;
}
