import { trait } from 'koota';
import type { InventoryState, Item, Tier, WeaponClass } from '../items';
import type { EnemyKind, StationKind } from '../level';
import type { SceneId } from './actions';

/** What the tactic rules want an enemy to do. */
export type TacticalIntent =
  'advance' | 'strike' | 'flank' | 'kite' | 'retreat' | 'rally_pack' | 'boss_surge';

/* ---------- world traits (one per world) ---------- */

/** World clock and master seed. */
export const Clock = trait({ seed: 0, tick: 0 });

export type FlowState = 'playing' | 'dead';

/** Run-wide state: where the player is and how the "production" rates them. */
export const Run = trait({
  scene: 'hub' as SceneId,
  depth: 0,
  flow: 'playing' as FlowState,
  /** Character progression: K-04 levels up via XP while dropped items remain fixed at drop level. */
  level: 1,
  xp: 0,
  xpNext: 100,
  /** 0..100. Raised by fast, stylish kills. */
  compliance: 0,
  /** 0..100. Raised by unscripted acts. */
  friction: 0,
  kills: 0,
  /** Kills in the current streak and steps left before it lapses. */
  streak: 0,
  streakSteps: 0,
  deaths: 0,
  sectorsCleared: 0,
  /** Furthest outpost reached (hub depth 0 to 4); replaying a zone does not raise it. */
  outpost: 0,
  /** Telemetry log: times the player "fell for" a staged trap (opened a too-convenient drop, etc.). */
  fellFor: 0,
  /** True once the sector's exit is usable. */
  exitOpen: false,
  /** Station in interact range, or '' when none. */
  nearStation: '' as StationKind | '',
  /** Index into level.stations of that station, -1 when none. */
  nearStationIndex: -1,
});

/** Everything the player owns. Mutated in place by the simulation. */
export const Inventory = trait(
  (): InventoryState => ({
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 2,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    nextId: 1,
  }),
);

export interface StockEntry {
  item: Item;
  price: number;
  currency: 'scrip' | 'tape' | 'redactions';
}
/** Vendor stock in the hub. Refreshed on arrival and on death. */
export const VendorStock = trait(() => ({
  buyback: [] as StockEntry[],
  merchant: [] as StockEntry[],
  gaffer: [] as StockEntry[],
  supervisor: [] as StockEntry[],
  /** Price of one vending machine pull. */
  gamblePrice: 60,
  /** Price of one stim at the merchant. */
  stimPrice: 25,
  /** Price of ordering another restock at Outpost II. */
  restockPrice: 120,
}));

/** Paint on the floor, one byte per level cell (PaintId). Affects movement. */
export interface PaintState {
  w: number;
  h: number;
  cells: Uint8Array;
  born?: Uint32Array;
}
export const PaintGrid = trait((): PaintState => ({ w: 0, h: 0, cells: new Uint8Array(0) }));

/* ---------- entity traits ---------- */

/** Non-colliding actor pose and attention for the view. */
export const Npc = trait({
  id: '',
  x: 0,
  z: 0,
  yaw: 0,
  state: '',
  callsign: '',
  idleLine: '',
  awareness: 0,
  cursor: 0,
  order: 0,
  braced: false,
});
/** Position on the ground plane in metres. */
export const Position = trait({ x: 0, z: 0 });
/** Position at the previous step, for render interpolation. Set prev = cur on teleport. */
export const PrevPosition = trait({ x: 0, z: 0 });
/** Heading in radians: 0 faces +z (south), +PI/2 faces +x (east). atan2(dx, dz). */
export const Facing = trait({ angle: 0, prev: 0 });
export const Velocity = trait({ x: 0, z: 0 });
export const Body = trait({ radius: 0.4 });
export const Health = trait({ hp: 100, max: 100 });

export const IsPlayer = trait();

export type PlayerAnim = 'idle' | 'move' | 'attack' | 'dodge' | 'hit' | 'dead';
export const Player = trait({
  state: 'idle' as PlayerAnim,
  /** Steps spent in the current state. */
  stateSteps: 0,
  /** Class of the equipped weapon, for animation and audio. */
  weaponClass: 'halberd' as WeaponClass,
  /** Index of the attack in the combo chain (0..2). */
  combo: 0,
  /** Total steps of the running attack (wind-up + active + recover), 0 when not attacking. */
  attackSteps: 0,
  /** Caffeine / Adrenaline. Dodges spend it; it refills over time and on kills. */
  energy: 100,
  energyMax: 100,
  dodgeCooldown: 0,
  dodgeCooldownTotal: 0,
  /** Steps of invulnerability left. */
  iframes: 0,
  /** Steps the player has stood completely still. */
  stillSteps: 0,
  /** Current move speed in m/s, for locomotion animation speed. */
  speed: 0,
  /** Baton Static Charge, 0..100. */
  staticDebt: 0,
});

export type EnemyAnim = 'idle' | 'chase' | 'windup' | 'strike' | 'recover' | 'stagger' | 'dead' | 'frozen';
export const Enemy = trait({
  kind: 'standin' as EnemyKind,
  state: 'idle' as EnemyAnim,
  stateSteps: 0,
  pack: 0,
  elite: false,
  level: 1,
  awake: false,
  /** Cardboard Pack Cue: armour replaced by painted cardboard. */
  fragile: false,
  /** Stagger build-up, 0..100. */
  stagger: 0,
  attackCooldown: 0,
  /** Current move speed in m/s. */
  speed: 0,
  /** Index of the attack being performed (kinds with several attacks). */
  attack: 0,
});

/**
 * Cached tactical intent of an enemy, chosen by the Sutra rule tree on a staggered cadence
 * (systems/tactics.ts) and turned into Yuka steering every step.
 */
export const Tactic = trait({
  intent: 'advance' as TacticalIntent,
  /** Tick of the last evaluation, -1 before the first. */
  evalTick: -1,
  /** Number of evaluations so far. */
  evals: 0,
  /** Tick of the first awake evaluation (start of the elite rally window), -1 before. */
  wakeTick: -1,
  /** Awake enemies within the ally radius at the last evaluation. */
  allies: 0,
  /** Rally anchor (the pack elite's position) for pack members in rally_pack. */
  ax: 0,
  az: 0,
});

/** A corpse waiting to dissolve into staging foam. Removed when steps reach 0. */
export const Corpse = trait({ kind: 'standin' as EnemyKind, steps: 0 });

export type ProjectileKind = 'zap' | 'slug' | 'canister' | 'round' | 'pellet';
export const Projectile = trait({
  kind: 'zap' as ProjectileKind,
  fromPlayer: false,
  damage: 0,
  /** Steps left to live. */
  ttl: 0,
  radius: 0.2,
  crit: false,
});

export type DropKind = 'item' | 'scrip' | 'stim' | 'tape' | 'redaction';
/** Loot lying on the floor. `item` is set when what === 'item'. */
export const Drop = trait({
  what: 'scrip' as DropKind,
  amount: 0,
  tier: 0 as Tier | 0,
  item: () => null as Item | null,
  /** Steps since it landed (for the drop arc and pickup delay). */
  age: 0,
});

/** A breakable prop of the level, addressed by its index in level.props. */
export const PropEntity = trait({ index: 0, kind: 'crate', hp: 1 });

/** Cardboard decoy left by a dodge (relic effect). */
/** `bursts`: a Exploding Decoy Cue, which ends in a splash of paint. `ailments`: AILMENT_BIT sum it carries. */
export const Decoy = trait({ steps: 0, bursts: false, ailments: 0 });
