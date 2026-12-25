import type { SimEvent } from '../../../shared/protocol';
import type { BossPhase, TensionBand } from '../../../shared/worldVocab';
import { Surface, WEAPON_CLASSES } from '../../../shared/worldVocab';
export const TENSION_SOUNDS = {
  escalate: 'tensionEscalate',
  boss_klaxon: 'bossArrivalKlaxon',
} as const;

export type TensionCue = keyof typeof TENSION_SOUNDS;

const TENSION_BAND_RANK: Readonly<Record<TensionBand, number>> = {
  extraction_relief: 0,
  recon: 1,
  escalating: 2,
  compressed: 3,
  boss_telegraph: 4,
  boss_climax: 5,
};

/**
 * Resolves which procedural tension foley cue (if any) should fire on a tension band
 * or boss phase transition. Returns null when tension stays flat or drops.
 */
export function tensionCueForTransition(
  prevBand: TensionBand | null,
  nextBand: TensionBand,
  prevBossPhase: BossPhase = 1,
  nextBossPhase: BossPhase = 1,
): TensionCue | null {
  if (nextBand === 'boss_telegraph' && prevBand !== 'boss_telegraph') return 'boss_klaxon';
  if (nextBand === 'boss_climax' && prevBand === 'boss_climax' && nextBossPhase > prevBossPhase) {
    return 'boss_klaxon';
  }
  if (nextBand === 'boss_climax' && prevBand !== 'boss_climax' && prevBand !== 'boss_telegraph') {
    return 'boss_klaxon';
  }
  if (
    prevBand !== null &&
    nextBand !== 'boss_climax' &&
    nextBand !== 'boss_telegraph' &&
    TENSION_BAND_RANK[nextBand] > TENSION_BAND_RANK[prevBand]
  ) {
    return 'escalate';
  }
  return null;
}

const SURFACE_NAMES: Record<number, string> = {
  [Surface.ASPHALT]: 'asphalt',
  [Surface.CONCRETE]: 'concrete',
  [Surface.GRATE]: 'grate',
  [Surface.LINOLEUM]: 'linoleum',
  [Surface.FLOODED]: 'flooded',
  [Surface.PLYWOOD]: 'plywood',
};

/** Weapon class named inside a weapon id ('rebar_halberd' -> 'halberd'), or null. */
export function weaponClassOf(weapon: string): string | null {
  for (const c of WEAPON_CLASSES) if (weapon.includes(c)) return c;
  return null;
}

const PROP_MATERIALS: Readonly<Record<string, 'wood' | 'metal' | 'electronic'>> = {
  crate: 'wood',
  table: 'wood',
  chair: 'wood',
  office_chair: 'wood',
  plywood_flat: 'wood',
  locker: 'metal',
  cart: 'metal',
  cable_spool: 'metal',
  barrel_red: 'metal',
  telescreen: 'electronic',
  terminal: 'electronic',
  floodlight_stand: 'electronic',
  camera_post: 'electronic',
  barrel: 'metal',
  dumpster: 'metal',
  pipe: 'metal',
  scaffold: 'metal',
  ac_unit: 'metal',
  vending: 'electronic',
  booth: 'electronic',
};

export type FurnitureMaterial = 'wood' | 'metal' | 'electronic' | 'glass' | 'concrete';

/** Material of a breakable prop kind for its break sound. */
export function propMaterial(kind: string): 'wood' | 'metal' | 'electronic' {
  const base = kind.split('#')[0] ?? kind;
  const direct = PROP_MATERIALS[base];
  if (direct) return direct;
  if (/barrel|dumpster|pipe|locker|cart|scaffold|ac_unit|cable/.test(base)) return 'metal';
  if (/camera|telescreen|terminal|floodlight|vending|booth/.test(base)) return 'electronic';
  return 'wood';
}

/** Material of destructible furniture or cover for demolition foley routing. */
export function furnitureMaterial(kind: string): FurnitureMaterial {
  const base = kind.split('#')[0] ?? kind;
  if (/glass|window|pane|display|showcase|vitrine/.test(base)) return 'glass';
  if (/concrete|pillar|planter|barrier|wall|block|bunker|jersey/.test(base)) return 'concrete';
  if (/industrial_crate|reinforced_crate|bulkhead|metal|steel|iron/.test(base)) return 'metal';
  return propMaterial(base);
}

/** Extended audio-only event shapes supported by `eventKeys` alongside `SimEvent`. */
export type AudioRoutingEvent =
  | SimEvent
  | { type: 'drop'; what: 'augment'; tier?: number; x?: number; z?: number }
  | { type: 'furniture_break'; material: FurnitureMaterial; x?: number; z?: number }
  | {
      type: 'coverDestroyed';
      material?: FurnitureMaterial;
      kind?: string;
      tier?: string;
      coverId?: string;
      x?: number;
      z?: number;
    }
  | { type: 'propBroken'; material?: FurnitureMaterial; kind?: string; x?: number; z?: number }
  | {
      type: 'aggro' | 'attack' | 'hurt' | 'move' | 'phase';
      kind: string;
      archetype?: string;
      x?: number;
      z?: number;
    }
  | { type: 'telegraph' | 'death'; kind: string; archetype?: string; x?: number; z?: number }
  | {
      type: 'boss';
      action: 'spawn' | 'telegraph' | 'attack' | 'phase' | 'death';
      kind: string;
      archetype?: string;
      x?: number;
      z?: number;
    }
  | { type: 'affix'; affix: string; archetype?: string; x?: number; z?: number };

/** EVENT_SOUNDS keys for an event, most specific first. Empty when the event is silent. */
export function eventKeys(e: AudioRoutingEvent): string[] {
  switch (e.type) {
    case 'swing':
    case 'shot': {
      const c = weaponClassOf(e.weapon);
      return c ? [`${e.type}:${c}`, e.type] : [e.type];
    }
    case 'telegraph':
      return e.archetype
        ? [`telegraph:${e.archetype}`, `telegraph:${e.kind}`, 'telegraph']
        : [`telegraph:${e.kind}`, 'telegraph'];
    case 'hit':
      return e.player ? ['hit:player', 'hit'] : e.crit ? ['hit:crit', 'hit'] : ['hit'];
    case 'death':
      return e.archetype
        ? [`death:${e.archetype}`, `death:${e.kind}`, 'death']
        : [`death:${e.kind}`, 'death'];
    case 'aggro':
    case 'attack':
    case 'hurt':
    case 'move':
      return e.archetype
        ? [`${e.type}:${e.archetype}`, `${e.type}:${e.kind}`, e.type]
        : [`${e.type}:${e.kind}`, e.type];
    case 'phase':
      return e.archetype
        ? [`phase:${e.archetype}`, `boss:phase:${e.archetype}`, `phase:${e.kind}`, `boss:phase:${e.kind}`]
        : [`phase:${e.kind}`, `boss:phase:${e.kind}`];
    case 'boss':
      return e.archetype
        ? [
            `boss:${e.action}:${e.archetype}`,
            `${e.action}:${e.archetype}`,
            `boss:${e.action}:${e.kind}`,
            `${e.action}:${e.kind}`,
            e.action,
          ]
        : [`boss:${e.action}:${e.kind}`, `${e.action}:${e.kind}`, e.action];
    case 'enemy_ability':
      return [
        `enemy_ability:${e.archetype}:${e.action}`,
        `enemy_ability:${e.action}`,
        `enemy_ability:${e.archetype}`,
        `attack:${e.archetype}`,
        'attack',
      ];
    case 'affix':
      return e.archetype
        ? [`affix:${e.affix}:${e.archetype}`, `affix:${e.affix}`, 'affix']
        : [`affix:${e.affix}`, 'affix'];
    case 'ailmentCombo':
      return [`ailmentCombo:${e.combo}`];
    case 'support':
      return [`support:${e.role}:${e.action}`];
    case 'hazard':
      return [`hazard:${e.kind}`];
    case 'heroEffect':
      return [`heroEffect:${e.effect}`];
    case 'outpost_service':
      return [`outpost_service:${e.action}`];
    case 'passiveProc':
      return [`passiveProc:${e.passiveId}:${e.phase}`];
    case 'step': {
      const s = SURFACE_NAMES[e.surface] ?? 'concrete';
      return e.wet ? [`step:${s}:wet`, `step:${s}`, 'step'] : [`step:${s}`, 'step'];
    }
    case 'drop': {
      if (e.what === 'item') {
        const tier = Math.min(6, Math.max(1, e.tier || 1));
        return [`drop:t${tier}`, 'drop'];
      }
      return [`drop:${e.what}`, 'drop'];
    }
    case 'pickup':
      if (e.what === 'item' && e.item?.kind === 'prop') return ['pickup:prop', 'pickup:item', 'pickup'];
      return [`pickup:${e.what}`, 'pickup'];
    case 'propBreak':
      return [`propBreak:${e.kind}`, `propBreak:${furnitureMaterial(e.kind)}`, 'propBreak'];
    case 'furniture_break':
      return [`furniture_break:${e.material}`, 'furniture_break'];
    case 'coverDestroyed': {
      const mat =
        e.material ?? (e.kind ? furnitureMaterial(e.kind) : e.tier ? furnitureMaterial(e.tier) : 'concrete');
      return [`furniture_break:${mat}`, `coverDestroyed:${mat}`, 'coverDestroyed'];
    }
    case 'propBroken': {
      const mat = e.material ?? (e.kind ? furnitureMaterial(e.kind) : 'wood');
      return [`furniture_break:${mat}`, `propBroken:${mat}`, 'propBroken'];
    }
    case 'equip':
      return e.item.weaponClass ? ['equip:weapon', 'equip'] : ['equip'];
    case 'vendor':
      return [`vendor:${e.action}`, 'vendor'];
    case 'compliance':
      return e.delta < 0 ? ['compliance:down'] : ['compliance'];
    case 'friction':
      return e.delta > 0 ? ['friction'] : [];
    case 'finaleBeat':
      return [`finaleBeat:${e.beat}`];
    default:
      return [(e as { type: string }).type];
  }
}

/** World position of an event, or null for sounds heard at the listener. */
export function eventPosition(e: SimEvent): { x: number; z: number } | null {
  return 'x' in e && 'z' in e && typeof e.x === 'number' && typeof e.z === 'number'
    ? { x: e.x, z: e.z }
    : null;
}

/** Left steps sound a little lower than right ones; more than `pitchVar` of the step sounds apart. */
const FOOT_PITCH = { l: 0.94, r: 1.06 } as const;

/** Playback speed that an event asks for, before the random share of the sound. */
export function pitchFor(e: SimEvent): number {
  return e.type === 'step' ? FOOT_PITCH[e.foot] : 1;
}

/** Big moments get a delay throw (multiplier on the sound's delay send). */
export function throwFor(e: SimEvent): number {
  if (e.type === 'hit' && e.killed) return 3;
  if (e.type === 'death' && e.elite) return 3;
  if (e.type === 'explosion' || e.type === 'playerDeath') return 2;
  return 1;
}
