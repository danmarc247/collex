import type { EffectId, ItemSlot, Stats, WeaponClass } from './types';

export interface BaseDef {
  id: string;
  name: string;
  kind: ItemSlot;
  weaponClass: WeaponClass | null;
  /** Stats at level 1, tier 1. Damage, armor and retention scale with level and tier. */
  stats: Stats;
  /** Exotic bases only come from the vending machine and from tier 4 and above. */
  exotic?: boolean;
}

const w = (id: string, name: string, weaponClass: WeaponClass, stats: Stats, exotic = false): BaseDef => ({
  id,
  name,
  kind: 'weapon',
  weaponClass,
  stats,
  exotic,
});
const a = (id: string, name: string, kind: ItemSlot, stats: Stats): BaseDef => ({
  id,
  name,
  kind,
  weaponClass: null,
  stats,
});

export const BASES: readonly BaseDef[] = [
  // Sonic Hammers (class id 'halberd'): heavy, slow, wide.
  w('rebar_halberd', 'Rebar Hammer', 'halberd', { damage: 24, attackSpeedPct: -25, splatterPct: 10 }),
  w('conduit_halberd', 'Pipe Hammer', 'halberd', { damage: 27, attackSpeedPct: -30, splatterPct: 5 }),
  w('boom_halberd', 'Speaker Hammer', 'halberd', {
    damage: 22,
    attackSpeedPct: -20,
    splatterPct: 15,
  }),
  // Shock-Batons: fast, stagger.
  w('shock_baton', 'Shock Baton', 'baton', { damage: 9, attackSpeedPct: 20, staggerPct: 25 }),
  w('taped_shocker', 'Stun Baton', 'baton', { damage: 8, attackSpeedPct: 25, staggerPct: 30 }),
  w('cable_truncheon', 'Cable Baton', 'baton', { damage: 10, attackSpeedPct: 15, staggerPct: 20 }),
  // Pneumatic Shotguns: short burst.
  w('pneumatic_shotgun', 'Pneumatic Shotgun', 'shotgun', { damage: 14, staggerPct: 15 }),
  w('slurry_shotgun', 'Slurry Shotgun', 'shotgun', { damage: 12, staggerPct: 20, splatterPct: 15 }),
  // Scoped Rifles: still, long range.
  w('telephoto_rifle', 'Scoped Rifle', 'rifle', { damage: 32, attackSpeedPct: -35, stillCritPct: 40 }),
  w('longlens_rifle', 'Sniper Rifle', 'rifle', { damage: 36, attackSpeedPct: -40, stillCritPct: 50 }),
  // Prop-Tools: exotic.
  w('leaky_floodlight', 'Floodlight', 'proptool', { damage: 11, splatterPct: 30 }, true),
  w('rigged_megaphone', 'Megaphone', 'proptool', { damage: 13, staggerPct: 35 }, true),

  a('plastic_visor', 'Plastic Visor', 'head', { armor: 3, detection: 1 }),
  a('ranging_optic', 'Targeting Visor', 'head', { armor: 2, critPct: 2, detection: 2 }),
  a('safety_goggles', 'Safety Goggles', 'head', { armor: 4, detection: 1 }),

  a('utility_coat', 'Work Coat', 'chest', { armor: 8, retention: 20 }),
  a('kevlar_rig', 'Kevlar Vest', 'chest', { armor: 12, retention: 10 }),
  a('hivis_vest', 'Safety Vest', 'chest', { armor: 5, retention: 35 }),

  a('work_grips', 'Work Gloves', 'gloves', { armor: 2, attackSpeedPct: 3 }),
  a('rigging_gloves', 'Heavy Gloves', 'gloves', { armor: 3, splatterPct: 8 }),
  a('foam_mitts', 'Padded Gloves', 'gloves', { armor: 1, attackSpeedPct: 5, splatterPct: 4 }),

  a('rubber_treads', 'Rubber Boots', 'boots', { armor: 3, moveSpeedPct: 3 }),
  a('steel_toe_treads', 'Steel-Toe Boots', 'boots', { armor: 5, moveSpeedPct: 1 }),
  a('slurry_waders', 'Slurry Waders', 'boots', { armor: 4, dodgeDistancePct: 6 }),

  a('visitor_pass', 'Visitor Badge', 'lanyard', { armor: 1, scripPct: 3 }),
  a('press_credentials', 'Press Badge', 'lanyard', { retention: 15, detection: 1 }),
  a('unpaid_intern', 'Intern Badge', 'lanyard', { retention: 10, scripPct: 5, caffeine: 5 }),
];

export const BASE_BY_ID: ReadonlyMap<string, BaseDef> = new Map(BASES.map((b) => [b.id, b]));

export function basesFor(kind: ItemSlot, weaponClass: WeaponClass | null, allowExotic: boolean): BaseDef[] {
  return BASES.filter(
    (b) =>
      b.kind === kind &&
      (weaponClass === null || b.weaponClass === weaponClass) &&
      (allowExotic || !b.exotic || weaponClass === 'proptool'),
  );
}

/* ---------- gems ---------- */

export interface GemDef {
  id: string;
  name: string;
  kind: 'lens' | 'cue';
  effect: EffectId;
  /** Small flat bonus the gem adds when socketed, at level 1. */
  stat: { key: 'damagePct' | 'cooldownPct' | 'critPct'; base: number; perLevel: number };
}

export const GEMS: readonly GemDef[] = [
  {
    id: 'lens_sodium_overdrive',
    name: 'Glare Lens',
    kind: 'lens',
    effect: 'sodium_overdrive',
    stat: { key: 'damagePct', base: 5, perLevel: 0.5 },
  },
  {
    id: 'lens_chromatic_shearing',
    name: 'Triple Strike Lens',
    kind: 'lens',
    effect: 'chromatic_shearing',
    stat: { key: 'critPct', base: 3, perLevel: 0.2 },
  },
  {
    id: 'lens_industrial_cyan',
    name: 'Speed Paint Lens',
    kind: 'lens',
    effect: 'industrial_cyan',
    stat: { key: 'damagePct', base: 4, perLevel: 0.4 },
  },
  {
    id: 'lens_monochrome_bleach',
    name: 'Compliance Lens',
    kind: 'lens',
    effect: 'monochrome_bleach',
    stat: { key: 'damagePct', base: 4, perLevel: 0.4 },
  },
  {
    id: 'cue_missed_mark',
    name: 'Freeze Dodge Cue',
    kind: 'cue',
    effect: 'missed_mark',
    stat: { key: 'cooldownPct', base: 4, perLevel: 0.3 },
  },
  {
    id: 'cue_budget_cut',
    name: 'Cardboard Pack Cue',
    kind: 'cue',
    effect: 'budget_cut',
    stat: { key: 'cooldownPct', base: 3, perLevel: 0.3 },
  },
  {
    id: 'cue_second_take',
    name: 'Exploding Decoy Cue',
    kind: 'cue',
    effect: 'second_take',
    stat: { key: 'cooldownPct', base: 3, perLevel: 0.3 },
  },
  {
    id: 'cue_cut_to_black',
    name: 'Void Tile Cue',
    kind: 'cue',
    effect: 'cut_to_black',
    stat: { key: 'critPct', base: 3, perLevel: 0.2 },
  },
];

export const GEM_BY_ID: ReadonlyMap<string, GemDef> = new Map(GEMS.map((g) => [g.id, g]));

export const PROP_BRICK_BASE = 'prop_brick';
