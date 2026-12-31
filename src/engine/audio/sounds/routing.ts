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

/** Writes EVENT_SOUNDS keys for an event into `out` (most specific first) without allocating. */
export function eventKeysInto(e: AudioRoutingEvent, out: string[]): string[] {
  out.length = 0;
  switch (e.type) {
    case 'swing':
    case 'shot': {
      const c = weaponClassOf(e.weapon);
      if (c) out.push(`${e.type}:${c}`);
      out.push(e.type);
      return out;
    }
    case 'telegraph':
      if (e.archetype) out.push(`telegraph:${e.archetype}`);
      out.push(`telegraph:${e.kind}`, 'telegraph');
      return out;
    case 'hit':
      if (e.player) out.push('hit:player');
      else {
        if (e.element) out.push(`hit:${e.element}`);
        if (e.crit) out.push('hit:crit');
      }
      out.push('hit');
      return out;
    case 'death':
      if (e.archetype) out.push(`death:${e.archetype}`);
      out.push(`death:${e.kind}`, 'death');
      return out;
    case 'aggro':
    case 'attack':
    case 'hurt':
    case 'move':
      if (e.archetype) out.push(`${e.type}:${e.archetype}`);
      out.push(`${e.type}:${e.kind}`, e.type);
      return out;
    case 'phase':
      if (e.archetype) out.push(`phase:${e.archetype}`, `boss:phase:${e.archetype}`);
      out.push(`phase:${e.kind}`, `boss:phase:${e.kind}`);
      return out;
    case 'boss':
      if (e.archetype) out.push(`boss:${e.action}:${e.archetype}`, `${e.action}:${e.archetype}`);
      out.push(`boss:${e.action}:${e.kind}`, `${e.action}:${e.kind}`, e.action);
      return out;
    case 'enemy_ability':
      out.push(
        `enemy_ability:${e.archetype}:${e.action}`,
        `enemy_ability:${e.action}`,
        `enemy_ability:${e.archetype}`,
        `attack:${e.archetype}`,
        'attack',
      );
      return out;
    case 'affix':
      if (e.archetype) out.push(`affix:${e.affix}:${e.archetype}`);
      out.push(`affix:${e.affix}`, 'affix');
      return out;
    case 'ailmentCombo':
      out.push(`ailmentCombo:${e.combo}`);
      return out;
    case 'support':
      out.push(`support:${e.role}:${e.action}`);
      return out;
    case 'relic':
      out.push(`relic:${e.effect}`, 'relic');
      return out;
    case 'inspector':
      out.push(`inspector:${e.action}`);
      return out;
    case 'trial':
      out.push(`trial:${e.cue}`);
      return out;
    case 'hazard':
      out.push(`hazard:${e.kind}`);
      return out;
    case 'heroEffect':
      out.push(`heroEffect:${e.effect}`);
      return out;
    case 'outpost_service':
      out.push(`outpost_service:${e.action}`);
      return out;
    case 'passiveProc':
      out.push(`passiveProc:${e.passiveId}:${e.phase}`);
      return out;
    case 'step': {
      const s = SURFACE_NAMES[e.surface] ?? 'concrete';
      if (e.wet) out.push(`step:${s}:wet`);
      out.push(`step:${s}`, 'step');
      return out;
    }
    case 'drop': {
      if (e.what === 'item') {
        const tier = Math.min(6, Math.max(1, e.tier || 1));
        out.push(`drop:t${tier}`, 'drop');
        return out;
      }
      out.push(`drop:${e.what}`, 'drop');
      return out;
    }
    case 'pickup':
      if (e.what === 'item' && e.item?.kind === 'prop') out.push('pickup:prop', 'pickup:item', 'pickup');
      else out.push(`pickup:${e.what}`, 'pickup');
      return out;
    case 'propBreak':
      out.push(`propBreak:${e.kind}`, `propBreak:${furnitureMaterial(e.kind)}`, 'propBreak');
      return out;
    case 'furniture_break':
      out.push(`furniture_break:${e.material}`, 'furniture_break');
      return out;
    case 'coverDestroyed': {
      const mat =
        e.material ?? (e.kind ? furnitureMaterial(e.kind) : e.tier ? furnitureMaterial(e.tier) : 'concrete');
      out.push(`furniture_break:${mat}`, `coverDestroyed:${mat}`, 'coverDestroyed');
      return out;
    }
    case 'propBroken': {
      const mat = e.material ?? (e.kind ? furnitureMaterial(e.kind) : 'wood');
      out.push(`furniture_break:${mat}`, `propBroken:${mat}`, 'propBroken');
      return out;
    }
    case 'equip':
      if (e.item.weaponClass) out.push('equip:weapon');
      out.push('equip');
      return out;
    case 'vendor':
      out.push(`vendor:${e.action}`, 'vendor');
      return out;
    case 'compliance':
      out.push(e.delta < 0 ? 'compliance:down' : 'compliance');
      return out;
    case 'friction':
      if (e.delta > 0) out.push('friction');
      return out;
    case 'finaleBeat':
      out.push(`finaleBeat:${e.beat}`);
      return out;
    default:
      out.push((e as { type: string }).type);
      return out;
  }
}

/** EVENT_SOUNDS keys for an event, most specific first. Empty when the event is silent. */
export function eventKeys(e: AudioRoutingEvent): string[] {
  return eventKeysInto(e, []);
}

/** Resolves a sound name from `table` for an event using scratch `keyBuf` without allocating. */
export function pickEventSound(
  e: AudioRoutingEvent,
  table: Readonly<Record<string, string | readonly string[]>>,
  keyBuf: string[],
  rnd: () => number,
): string | undefined {
  const keys = eventKeysInto(e, keyBuf);
  for (let i = 0; i < keys.length; i++) {
    const entry = table[keys[i] as string];
    if (!entry) continue;
    return typeof entry === 'string' ? entry : entry[Math.floor(rnd() * entry.length)];
  }
  return undefined;
}

/** World position of an event, or null for sounds heard at the listener. */
export function eventPosition(e: SimEvent): { x: number; z: number } | null {
  return 'x' in e && 'z' in e && typeof e.x === 'number' && typeof e.z === 'number'
    ? { x: e.x, z: e.z }
    : null;
}

/** Left steps sound a little lower than right ones; more than `pitchVar` of the step sounds apart. */
const FOOT_PITCH = { l: 0.94, r: 1.06 } as const;

/** A critical hit keeps the sound of its element and rings higher. A plain one has a sound of its own. */
const ELEMENT_CRIT_PITCH = 1.18;

/** Playback speed that an event asks for, before the random share of the sound. */
export function pitchFor(e: SimEvent): number {
  if (e.type === 'hit') return e.crit && e.element && !e.player ? ELEMENT_CRIT_PITCH : 1;
  return e.type === 'step' ? FOOT_PITCH[e.foot] : 1;
}

/** Big moments get a delay throw (multiplier on the sound's delay send). */
export function throwFor(e: SimEvent): number {
  if (e.type === 'hit' && e.killed) return 3;
  if (e.type === 'death' && e.elite) return 3;
  if (e.type === 'explosion' || e.type === 'playerDeath') return 2;
  return 1;
}

/** Keep generated routing and voice limits intact when selecting a more specific recording. */
export function recordingFor(e: SimEvent, name: string): string {
  if (e.type === 'drop' && e.what === 'item' && e.gear)
    return e.tier === 6 ? 'drop_artifact_6' : `drop_${e.gear}_${e.tier}`;
  if (e.type === 'swing' && name === 'swing_proptool') {
    if (e.toolBase === 'rigged_megaphone') return 'swing_megaphone';
    if (e.toolBase === 'leaky_floodlight') return 'swing_floodlight';
  }
  if (e.type === 'hit' && (name === 'hit' || name === 'hit_crit')) {
    if (e.staggered) return 'stagger';
    if (e.surface) return `hit_${e.surface}_${e.crit ? 'crit' : e.amount >= 25 ? 'heavy' : 'light'}`;
  }
  return name;
}
