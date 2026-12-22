import type { Entity } from 'koota';
import { Paint, type PaintId } from '../events';
import { ITEM_SLOTS, type ItemSlot } from '../items';
import { type PropKind, Tile } from '../level';
import { cellAt } from '../nav';
import { sheetWeaponDamage } from '../sheetNumbers';
import type { Sim } from '../sim';
import { Body, Enemy, Facing, Inventory, Player, Position, Run } from '../traits';
import {
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  getActiveChassisProfile,
  normalizeCharacterLevel,
} from './chassisProfiles';
import { moveCircle } from './collide';
import { damageEnemy, hitProvingTarget } from './combat';
import { angleDiff, must, run, type SimInternal } from './internal';
import { splatArc, splatBlob } from './paint';
import { breakPropsInRadius, damageProp, propsInArc } from './props';
import type { ProvingAilment, ProvingTarget } from './provingBay';

const STEP_S = 1 / 60;
const SLOT_COUNT = 4;
const DASH_SHATTER_PAD = 0.35;
const DASH_SHATTER_EXCLUDE: readonly PropKind[] = ['barrel_red'];

/** Identifiers for Sector 1 item-granted active skills on the 1-2-3-4 hotbar. */
export type SkillId =
  | 'arc_discharge'
  | 'pneumatic_breach'
  | 'rail_overwatch'
  | 'sodium_flare'
  | 'hydraulic_surge'
  | 'rig_overclock'
  | 'cryo_vent'
  | 'telemetry_ping'
  | 'void_shutter'
  | 'rebar_sweep';

export type SkillPhase = 'idle' | 'windup' | 'active' | 'recovery';
export type SkillSlotIndex = 0 | 1 | 2 | 3;
export type SkillSourceSlot = ItemSlot | 'lens' | 'cue';
export type SkillDelivery = 'radial' | 'cone' | 'line' | 'dash';

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
  energyCost: number;
  cooldownSteps: number;
  maxCharges: number;
  windupSteps: number;
  activeSteps: number;
  recoverySteps: number;
  dodgeCancelable: boolean;
  channeled: boolean;
  delivery: SkillDelivery;
  range: number;
  arc: number;
  damageMult: number;
  stagger: number;
  knockback: number;
  paint: PaintId;
  /** Interval in steps between repeated hits on channeled skills. */
  tickIntervalSteps?: number;
  /** Forward movement speed in m/s during dash delivery. */
  dashSpeed?: number;
  /** Invulnerability steps granted when the active phase begins. */
  iframes?: number;
  /** Energy refunded per enemy hit. */
  energyOnHit?: number;
}

export const SKILL_DEFS: Record<SkillId, SkillDef> = {
  arc_discharge: {
    id: 'arc_discharge',
    name: 'Arc Discharge',
    description: 'Dump capacitor charge in a 360-degree industrial arc pulse that staggers nearby targets.',
    energyCost: 20,
    cooldownSteps: 180,
    maxCharges: 1,
    windupSteps: 6,
    activeSteps: 4,
    recoverySteps: 10,
    dodgeCancelable: true,
    channeled: false,
    delivery: 'radial',
    range: 3.6,
    arc: Math.PI * 2,
    damageMult: 1.45,
    stagger: 45,
    knockback: 0.7,
    paint: Paint.CYAN,
  },
  pneumatic_breach: {
    id: 'pneumatic_breach',
    name: 'Pneumatic Breach',
    description: 'Vent compressed cylinder pressure in a forward cone with heavy knockback.',
    energyCost: 25,
    cooldownSteps: 240,
    maxCharges: 1,
    windupSteps: 10,
    activeSteps: 3,
    recoverySteps: 12,
    dodgeCancelable: true,
    channeled: false,
    delivery: 'cone',
    range: 4.5,
    arc: Math.PI * 0.55,
    damageMult: 1.85,
    stagger: 60,
    knockback: 1.4,
    paint: Paint.OCHRE,
  },
  rail_overwatch: {
    id: 'rail_overwatch',
    name: 'Rail Overwatch',
    description: 'Anchor stance and fire a high-velocity piercing rail slug downrange.',
    energyCost: 30,
    cooldownSteps: 300,
    maxCharges: 1,
    windupSteps: 14,
    activeSteps: 2,
    recoverySteps: 14,
    dodgeCancelable: false,
    channeled: false,
    delivery: 'line',
    range: 11.0,
    arc: 0.4,
    damageMult: 2.35,
    stagger: 50,
    knockback: 0.8,
    paint: Paint.CYAN,
  },
  sodium_flare: {
    id: 'sodium_flare',
    name: 'Sodium Flare',
    description: 'Detonate a dual-stack sodium flash cartridge, scorching targets in amber paint.',
    energyCost: 15,
    cooldownSteps: 150,
    maxCharges: 2,
    windupSteps: 4,
    activeSteps: 4,
    recoverySteps: 6,
    dodgeCancelable: true,
    channeled: false,
    delivery: 'radial',
    range: 4.0,
    arc: Math.PI * 2,
    damageMult: 1.1,
    stagger: 35,
    knockback: 0.4,
    paint: Paint.AMBER,
  },
  hydraulic_surge: {
    id: 'hydraulic_surge',
    name: 'Hydraulic Surge',
    description: 'Fire boot actuators to surge forward through contacts with impact shock.',
    energyCost: 18,
    cooldownSteps: 210,
    maxCharges: 2,
    windupSteps: 3,
    activeSteps: 8,
    recoverySteps: 7,
    dodgeCancelable: true,
    channeled: false,
    delivery: 'dash',
    range: 3.2,
    arc: Math.PI * 2,
    damageMult: 1.3,
    stagger: 40,
    knockback: 0.9,
    dashSpeed: 12,
    paint: Paint.CYAN,
  },
  rig_overclock: {
    id: 'rig_overclock',
    name: 'Rig Overclock',
    description: 'Override chest limiter safeties for a brief invulnerable surge and shockwave.',
    energyCost: 35,
    cooldownSteps: 420,
    maxCharges: 1,
    windupSteps: 12,
    activeSteps: 6,
    recoverySteps: 12,
    dodgeCancelable: false,
    channeled: false,
    delivery: 'radial',
    range: 5.0,
    arc: Math.PI * 2,
    damageMult: 2.1,
    stagger: 75,
    knockback: 1.2,
    iframes: 18,
    paint: Paint.WHITE,
  },
  cryo_vent: {
    id: 'cryo_vent',
    name: 'Cryo-Aerosol Vent',
    description: 'Channel a continuous pressurized coolant stream across a forward cone.',
    energyCost: 22,
    cooldownSteps: 240,
    maxCharges: 1,
    windupSteps: 5,
    activeSteps: 30,
    recoverySteps: 8,
    dodgeCancelable: true,
    channeled: true,
    delivery: 'cone',
    range: 4.2,
    arc: Math.PI * 0.45,
    damageMult: 0.55,
    tickIntervalSteps: 6,
    stagger: 20,
    knockback: 0.15,
    paint: Paint.FOAM,
  },
  telemetry_ping: {
    id: 'telemetry_ping',
    name: 'Telemetry Ping',
    description: 'Broadcast a wide-band tactical scan pulse that harvests capacitor energy on hit.',
    energyCost: 12,
    cooldownSteps: 120,
    maxCharges: 2,
    windupSteps: 4,
    activeSteps: 3,
    recoverySteps: 5,
    dodgeCancelable: true,
    channeled: false,
    delivery: 'radial',
    range: 6.0,
    arc: Math.PI * 2,
    damageMult: 0.85,
    stagger: 30,
    knockback: 0.2,
    energyOnHit: 4,
    paint: Paint.CYAN,
  },
  void_shutter: {
    id: 'void_shutter',
    name: 'Void Shutter',
    description: 'Trip three-charge blackout strobes that stagger nearby hostiles and stain void tiles.',
    energyCost: 14,
    cooldownSteps: 180,
    maxCharges: 3,
    windupSteps: 2,
    activeSteps: 4,
    recoverySteps: 6,
    dodgeCancelable: true,
    channeled: false,
    delivery: 'radial',
    range: 3.4,
    arc: Math.PI * 2,
    damageMult: 1.15,
    stagger: 50,
    knockback: 0.5,
    paint: Paint.VOID,
  },
  rebar_sweep: {
    id: 'rebar_sweep',
    name: 'Rebar Sweep',
    description: 'Commit to a heavy full-circle pole-cannon sweep with high stagger and laceration.',
    energyCost: 28,
    cooldownSteps: 270,
    maxCharges: 1,
    windupSteps: 12,
    activeSteps: 5,
    recoverySteps: 11,
    dodgeCancelable: false,
    channeled: false,
    delivery: 'radial',
    range: 3.8,
    arc: Math.PI * 2,
    damageMult: 2.2,
    stagger: 65,
    knockback: 1.1,
    paint: Paint.CRIMSON,
  },
};

export interface SkillSlotState {
  skillId: SkillId | null;
  sourceItemId: number | null;
  sourceSlot: SkillSourceSlot | null;
  charges: number;
  maxCharges: number;
  cooldownSteps: number;
  rechargeSteps: number;
  phase: SkillPhase;
  phaseSteps: number;
  channeling: boolean;
}

export interface SkillLoadoutState {
  slots: [SkillSlotState, SkillSlotState, SkillSlotState, SkillSlotState];
  /** Index 0..3 of the currently executing slot, or -1 when idle. */
  activeSlot: number;
  /** Fixed world-plane angle locked at skill cast start. */
  castAngle: number;
  /** Enemy entity ids already damaged in the current cast or channel tick. */
  hitEntities: number[];
}

export interface SkillGrantingItem {
  id: number;
  name?: string;
  grantedSkills?: readonly SkillId[];
  sockets?: {
    lens: SkillGrantingItem | null;
    cue: SkillGrantingItem | null;
  } | null;
}

export type EquippedItemsMap = Partial<Record<ItemSlot, SkillGrantingItem | null>>;

export type SkillLoadoutSaveSlots = [string | null, string | null, string | null, string | null];

export interface ChassisSkillGrant {
  readonly skillId: SkillId;
  readonly profileId: ChassisProfileId;
  readonly unlockLevel: number;
}

/** Signature active skills unlocked by character level per Chassis Profile. */
export const CHASSIS_SKILL_UNLOCKS: Readonly<Record<ChassisProfileId, readonly ChassisSkillGrant[]>> =
  Object.freeze({
    vanguard_breacher: Object.freeze([
      Object.freeze({ skillId: 'pneumatic_breach', profileId: 'vanguard_breacher', unlockLevel: 1 }),
      Object.freeze({
        skillId: 'rebar_sweep',
        profileId: 'vanguard_breacher',
        unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      }),
      Object.freeze({
        skillId: 'rig_overclock',
        profileId: 'vanguard_breacher',
        unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      }),
    ]),
    arc_technician: Object.freeze([
      Object.freeze({ skillId: 'arc_discharge', profileId: 'arc_technician', unlockLevel: 1 }),
      Object.freeze({
        skillId: 'hydraulic_surge',
        profileId: 'arc_technician',
        unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      }),
      Object.freeze({
        skillId: 'cryo_vent',
        profileId: 'arc_technician',
        unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      }),
    ]),
    optic_marksman: Object.freeze([
      Object.freeze({ skillId: 'telemetry_ping', profileId: 'optic_marksman', unlockLevel: 1 }),
      Object.freeze({
        skillId: 'rail_overwatch',
        profileId: 'optic_marksman',
        unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      }),
      Object.freeze({
        skillId: 'void_shutter',
        profileId: 'optic_marksman',
        unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      }),
    ]),
  });

export interface SkillEligibilityResult {
  readonly eligible: boolean;
  readonly source: 'chassis' | 'item' | 'locked';
  readonly reason?: string;
  readonly unlockLevel?: number;
  readonly itemName?: string;
  readonly sourceItemId?: number | null;
  readonly sourceSlot?: SkillSourceSlot | null;
  readonly sourceLabel?: string;
  readonly profileId?: ChassisProfileId;
}

export interface SkillPoolEntry {
  readonly skillId: SkillId;
  readonly def: SkillDef;
  readonly eligibility: SkillEligibilityResult;
}

export interface SkillActions {
  skill1?: boolean;
  skill2?: boolean;
  skill3?: boolean;
  skill4?: boolean;
  aimX?: number;
  aimZ?: number;
  dodge?: boolean;
}

export type SkillEvent =
  | {
      type: 'skillCast';
      slot: SkillSlotIndex;
      skillId: SkillId;
      x: number;
      z: number;
      angle: number;
      energySpent: number;
      chargesLeft: number;
    }
  | {
      type: 'skillHit';
      slot: SkillSlotIndex;
      skillId: SkillId;
      target: number;
      x: number;
      z: number;
      amount: number;
      crit: boolean;
      killed: boolean;
    }
  | {
      type: 'skillReady';
      slot: SkillSlotIndex;
      skillId: SkillId;
      charges: number;
      maxCharges: number;
    };

function emptySkillSlot(): SkillSlotState {
  return {
    skillId: null,
    sourceItemId: null,
    sourceSlot: null,
    charges: 0,
    maxCharges: 0,
    cooldownSteps: 0,
    rechargeSteps: 0,
    phase: 'idle',
    phaseSteps: 0,
    channeling: false,
  };
}

/** Creates an empty 4-slot skill loadout state for the 1-2-3-4 hotbar. */
export function createSkillLoadout(): SkillLoadoutState {
  return {
    slots: [emptySkillSlot(), emptySkillSlot(), emptySkillSlot(), emptySkillSlot()],
    activeSlot: -1,
    castAngle: 0,
    hitEntities: [],
  };
}

function isValidSlotIndex(slot: number): slot is SkillSlotIndex {
  return Number.isInteger(slot) && slot >= 0 && slot < SLOT_COUNT;
}

function isSkillId(id: string): id is SkillId {
  return Object.hasOwn(SKILL_DEFS, id);
}

interface GrantedSkillEntry {
  skillId: SkillId;
  sourceItemId: number;
  sourceSlot: SkillSourceSlot;
  itemName?: string;
}

function collectGrantedSkills(equipped: EquippedItemsMap): GrantedSkillEntry[] {
  const out: GrantedSkillEntry[] = [];
  for (const itemSlot of ITEM_SLOTS) {
    const item = equipped[itemSlot];
    if (!item) continue;
    for (const skillId of item.grantedSkills ?? []) {
      if (isSkillId(skillId)) {
        out.push({ skillId, sourceItemId: item.id, sourceSlot: itemSlot, itemName: item.name });
      }
    }
    if (item.sockets) {
      if (item.sockets.lens) {
        for (const skillId of item.sockets.lens.grantedSkills ?? []) {
          if (isSkillId(skillId)) {
            out.push({
              skillId,
              sourceItemId: item.sockets.lens.id,
              sourceSlot: 'lens',
              itemName: item.sockets.lens.name,
            });
          }
        }
      }
      if (item.sockets.cue) {
        for (const skillId of item.sockets.cue.grantedSkills ?? []) {
          if (isSkillId(skillId)) {
            out.push({
              skillId,
              sourceItemId: item.sockets.cue.id,
              sourceSlot: 'cue',
              itemName: item.sockets.cue.name,
            });
          }
        }
      }
    }
  }
  return out;
}

function clearSlot(loadout: SkillLoadoutState, slot: SkillSlotIndex): void {
  const cur = loadout.slots[slot];
  if (loadout.activeSlot === slot || cur.channeling) {
    if (loadout.activeSlot === slot) {
      loadout.activeSlot = -1;
      loadout.hitEntities = [];
    }
  }
  loadout.slots[slot] = emptySkillSlot();
}

/**
 * Synchronizes hotbar slots 0..3 with currently equipped items and socketed lens/cue modules.
 * Preserves existing slot bindings and cooldowns for items that stay equipped, removes unequipped
 * skills (canceling any active channel immediately), and assigns new skills to the first open slot.
 */
export function syncGrantedSkills(
  loadout: SkillLoadoutState,
  equippedOrInv: EquippedItemsMap | { equipped: EquippedItemsMap },
): void {
  const equipped = 'equipped' in equippedOrInv ? equippedOrInv.equipped : equippedOrInv;
  const grants = collectGrantedSkills(equipped);

  // 1. Remove any bound item-granted skill whose granting item or socket module is no longer equipped.
  //    Chassis-unlocked bindings (sourceItemId === null && sourceSlot === null) are preserved.
  for (let i = 0; i < SLOT_COUNT; i++) {
    const idx = i as SkillSlotIndex;
    const s = loadout.slots[idx];
    if (s.skillId === null) continue;
    if (s.sourceItemId === null && s.sourceSlot === null) continue;
    const stillGranted = grants.some(
      (g) => g.skillId === s.skillId && g.sourceItemId === s.sourceItemId && g.sourceSlot === s.sourceSlot,
    );
    if (!stillGranted) {
      clearSlot(loadout, idx);
    }
  }

  // 2. Auto-assign newly equipped skills to the first free slot 0..3.
  for (const g of grants) {
    const alreadyBound = loadout.slots.some((s) => s.skillId === g.skillId);
    if (alreadyBound) continue;
    const freeIdx = loadout.slots.findIndex((s) => s.skillId === null);
    if (freeIdx < 0) break;
    const def = SKILL_DEFS[g.skillId];
    loadout.slots[freeIdx as SkillSlotIndex] = {
      skillId: g.skillId,
      sourceItemId: g.sourceItemId,
      sourceSlot: g.sourceSlot,
      charges: def.maxCharges,
      maxCharges: def.maxCharges,
      cooldownSteps: 0,
      rechargeSteps: 0,
      phase: 'idle',
      phaseSteps: 0,
      channeling: false,
    };
  }
}

/** Swaps two hotbar slots (0..3), preserving active slot tracking. Accepts either a `SkillLoadoutState` or a `Sim`. */
export function swapSkillSlots(
  loadoutOrSim: SkillLoadoutState | Sim,
  a: SkillSlotIndex | number,
  b: SkillSlotIndex | number,
): boolean {
  const loadout = 'world' in loadoutOrSim ? getSkillLoadout(loadoutOrSim) : loadoutOrSim;
  if (!isValidSlotIndex(a) || !isValidSlotIndex(b) || a === b) return false;
  const tmp = loadout.slots[a];
  loadout.slots[a] = loadout.slots[b];
  loadout.slots[b] = tmp;
  if (loadout.activeSlot === a) loadout.activeSlot = b;
  else if (loadout.activeSlot === b) loadout.activeSlot = a;
  return true;
}

/**
 * Assigns a skill (or null to clear) into a hotbar slot (0..3).
 * If the skill is already bound in another slot, swaps it into the target slot.
 */
export function assignSkill(
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  skillId: SkillId | null,
  source?: { sourceItemId?: number | null; sourceSlot?: SkillSourceSlot | null },
): boolean {
  if (!isValidSlotIndex(slot)) return false;
  if (skillId === null) {
    clearSlot(loadout, slot);
    return true;
  }
  if (!isSkillId(skillId)) return false;
  const existingIdx = loadout.slots.findIndex((s) => s.skillId === skillId);
  if (existingIdx >= 0) {
    if (existingIdx === slot) return true;
    return swapSkillSlots(loadout, slot, existingIdx as SkillSlotIndex);
  }
  clearSlot(loadout, slot);
  const def = SKILL_DEFS[skillId];
  loadout.slots[slot] = {
    skillId,
    sourceItemId: source?.sourceItemId ?? null,
    sourceSlot: source?.sourceSlot ?? null,
    charges: def.maxCharges,
    maxCharges: def.maxCharges,
    cooldownSteps: 0,
    rechargeSteps: 0,
    phase: 'idle',
    phaseSteps: 0,
    channeling: false,
  };
  return true;
}

function scaledCooldownSteps(sim: SimInternal, baseSteps: number): number {
  const cdrPct = sim.p.stats.cooldownPct ?? 0;
  return Math.max(1, Math.round(baseSteps * Math.max(0.2, 1 - cdrPct / 100)));
}

/** Returns true if no skill is active or the currently active skill permits dodge-canceling. */
export function canDodgeCancelSkill(loadout: SkillLoadoutState): boolean {
  if (!isValidSlotIndex(loadout.activeSlot)) return true;
  const s = loadout.slots[loadout.activeSlot];
  if (!s.skillId || s.phase === 'idle') return true;
  return SKILL_DEFS[s.skillId].dodgeCancelable;
}

/**
 * Cancels the active skill when the player dodges, if that skill is dodge-cancelable.
 * Returns true if an active skill was canceled.
 */
export function cancelSkillOnDodge(loadout: SkillLoadoutState): boolean {
  if (!isValidSlotIndex(loadout.activeSlot)) return false;
  const s = loadout.slots[loadout.activeSlot];
  if (!s.skillId || s.phase === 'idle') return false;
  const def = SKILL_DEFS[s.skillId];
  if (!def.dodgeCancelable) return false;
  s.phase = 'idle';
  s.phaseSteps = 0;
  s.channeling = false;
  loadout.activeSlot = -1;
  loadout.hitEntities = [];
  return true;
}

/** Attempts to cast the skill in `slot` (0..3). Returns the emitted `skillCast` event or null if blocked. */
export function castSkillSlot(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  aim?: { aimX?: number; aimZ?: number },
): SkillEvent | null {
  if (!isValidSlotIndex(slot)) return null;
  const pe = sim.player;
  if (!pe) return null;
  const r = run(sim.world);
  const P = must(pe.get(Player));
  if (r.flow !== 'playing' || P.state === 'dead' || P.state === 'dodge' || P.state === 'hit') {
    return null;
  }
  if (loadout.activeSlot !== -1) return null;

  const s = loadout.slots[slot];
  if (!s.skillId || isForeignChassisSlot(sim, s)) return null;
  const def = SKILL_DEFS[s.skillId];
  if (s.charges < 1 || P.energy < def.energyCost) return null;

  const pos = must(pe.get(Position));
  const fac = must(pe.get(Facing));
  const ax = (aim?.aimX ?? pos.x) - pos.x;
  const az = (aim?.aimZ ?? pos.z) - pos.z;
  const angle = Math.hypot(ax, az) > 1e-4 ? Math.atan2(ax, az) : fac.angle;

  P.energy -= def.energyCost;
  if (P.state === 'attack') {
    P.state = 'idle';
    P.stateSteps = 0;
    P.attackSteps = 0;
  }
  pe.set(Player, P);

  fac.angle = angle;
  pe.set(Facing, fac);

  s.charges -= 1;
  const cd = scaledCooldownSteps(sim, def.cooldownSteps);
  if (s.rechargeSteps <= 0) {
    s.rechargeSteps = cd;
  }
  s.cooldownSteps = s.charges === 0 ? s.rechargeSteps : 0;
  s.phase = 'windup';
  s.phaseSteps = 0;
  s.channeling = def.channeled;

  loadout.activeSlot = slot;
  loadout.castAngle = angle;
  loadout.hitEntities = [];

  return {
    type: 'skillCast',
    slot,
    skillId: s.skillId,
    x: pos.x,
    z: pos.z,
    angle,
    energySpent: def.energyCost,
    chargesLeft: s.charges,
  };
}

function lastHitCritAndKilled(sim: SimInternal, target: number): { crit: boolean; killed: boolean } {
  for (let i = sim.events.length - 1; i >= 0; i--) {
    const ev = sim.events[i];
    if (ev && ev.type === 'hit' && ev.target === target) {
      return { crit: ev.crit, killed: ev.killed };
    }
  }
  return { crit: false, killed: false };
}

function applyEnemySkillHit(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  def: SkillDef,
  e: Entity,
  rawDamage: number,
  dirX: number,
  dirZ: number,
  out: SkillEvent[],
): void {
  const id = e as number;
  if (loadout.hitEntities.includes(id)) return;
  loadout.hitEntities.push(id);

  const pos = must(e.get(Position));
  const amount = damageEnemy(sim, e, rawDamage, {
    crit: true,
    dirX,
    dirZ,
    knockback: def.knockback,
    stagger: def.stagger,
    leech: true,
  });
  if (amount <= 0) return;

  const { crit, killed } = lastHitCritAndKilled(sim, id);
  out.push({
    type: 'skillHit',
    slot,
    skillId: def.id,
    target: id,
    x: pos.x,
    z: pos.z,
    amount,
    crit,
    killed,
  });

  if (def.energyOnHit && sim.player) {
    const P = must(sim.player.get(Player));
    P.energy = Math.min(P.energyMax, P.energy + def.energyOnHit);
    sim.player.set(Player, P);
  }
}

function provingAilmentsForSkill(skillId: SkillId): Partial<Record<ProvingAilment, number>> | undefined {
  switch (skillId) {
    case 'arc_discharge':
    case 'rail_overwatch':
    case 'telemetry_ping':
      return { shock: 45 };
    case 'sodium_flare':
      return { burn: 55 };
    case 'cryo_vent':
      return { cryo: 35 };
    case 'pneumatic_breach':
    case 'rebar_sweep':
      return { corrosive: 30 };
    default:
      return undefined;
  }
}

function applyProvingSkillHit(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  def: SkillDef,
  target: ProvingTarget,
  rawDamage: number,
  out: SkillEvent[],
): void {
  const keyId = -1000 - target.index;
  if (loadout.hitEntities.includes(keyId)) return;
  loadout.hitEntities.push(keyId);

  const res = hitProvingTarget(sim, target, rawDamage, {
    crit: true,
    stagger: def.stagger,
    leech: true,
    ailments: provingAilmentsForSkill(def.id),
  });
  if (!res || res.effectiveDamage <= 0) return;

  out.push({
    type: 'skillHit',
    slot,
    skillId: def.id,
    target: target.entityId,
    x: target.x,
    z: target.z,
    amount: res.effectiveDamage,
    crit: res.crit,
    killed: res.killed,
  });

  if (def.energyOnHit && sim.player) {
    const P = must(sim.player.get(Player));
    P.energy = Math.min(P.energyMax, P.energy + def.energyOnHit);
    sim.player.set(Player, P);
  }
}

function distanceToRaySegment(
  px: number,
  pz: number,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
): { dist: number; along: number } {
  const rx = px - ox;
  const rz = pz - oz;
  const along = Math.max(0, Math.min(maxDist, rx * dx + rz * dz));
  const cx = ox + dx * along;
  const cz = oz + dz * along;
  return { dist: Math.hypot(px - cx, pz - cz), along };
}

function maxWallFreeRange(
  sim: SimInternal,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxRange: number,
): number {
  const steps = Math.max(1, Math.ceil(maxRange / 0.25));
  for (let i = 1; i <= steps; i++) {
    const d = (maxRange * i) / steps;
    const c = cellAt(sim.nav, ox + dx * d, oz + dz * d);
    if (c < 0 || sim.level.tiles[c] === Tile.WALL) {
      return (maxRange * (i - 1)) / steps;
    }
  }
  return maxRange;
}

function executeSkillActiveStep(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  s: SkillSlotState,
  def: SkillDef,
  out: SkillEvent[],
): void {
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  const pos = must(pe.get(Position));
  const baseDamage = sheetWeaponDamage(sim.p.stats, run(sim.world).level, P.weaponClass, sim.p.hasWeapon);
  const rawDamage = baseDamage * def.damageMult;
  const angle = loadout.castAngle;

  if (def.iframes && s.phaseSteps === 0) {
    P.iframes = Math.max(P.iframes, def.iframes);
    pe.set(Player, P);
  }

  if (def.delivery === 'dash') {
    const speed = def.dashSpeed ?? 12;
    const dx = Math.sin(angle) * speed * STEP_S;
    const dz = Math.cos(angle) * speed * STEP_S;
    const body = must(pe.get(Body));
    const smashRadius = body.radius + DASH_SHATTER_PAD;
    breakPropsInRadius(sim, pos.x, pos.z, smashRadius, DASH_SHATTER_EXCLUDE);
    const stepDist = Math.hypot(dx, dz);
    const subSteps = Math.max(1, Math.ceil(stepDist / smashRadius));
    for (let st = 1; st <= subSteps; st++) {
      const sx = pos.x + (dx * st) / subSteps;
      const sz = pos.z + (dz * st) / subSteps;
      const c = cellAt(sim.nav, sx, sz);
      if (c < 0 || sim.level.tiles[c] === Tile.WALL) break;
      breakPropsInRadius(sim, sx, sz, smashRadius, DASH_SHATTER_EXCLUDE);
    }
    moveCircle(sim.nav, pos, dx, dz, body.radius);
    pe.set(Position, pos);

    const hitRadius = body.radius + 0.75;
    for (const e of [...sim.world.query(Enemy, Position, Body)]) {
      const eb = e.get(Body);
      if (!eb) continue;
      const ep = must(e.get(Position));
      const ex = ep.x - pos.x;
      const ez = ep.z - pos.z;
      const d = Math.hypot(ex, ez);
      if (d > hitRadius + eb.radius) continue;
      const len = d || 1;
      applyEnemySkillHit(sim, loadout, slot, def, e, rawDamage, ex / len, ez / len, out);
    }
    if (sim.provingBay) {
      for (const target of sim.provingBay.targets) {
        const d = Math.hypot(target.x - pos.x, target.z - pos.z);
        if (d > hitRadius + target.radius) continue;
        applyProvingSkillHit(sim, loadout, slot, def, target, rawDamage, out);
      }
    }
    if (s.phaseSteps === 0 && def.paint !== Paint.NONE) {
      splatBlob(sim, pos.x, pos.z, 1.4, def.paint, angle);
    }
    return;
  }

  // Non-dash channeled skills strike on cadence; burst skills strike once on entering active.
  if (def.channeled) {
    const cadence = def.tickIntervalSteps ?? 6;
    if (s.phaseSteps % cadence !== 0) return;
    loadout.hitEntities = [];
  } else if (s.phaseSteps !== 0) {
    return;
  }

  if (def.delivery === 'line') {
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const effRange = maxWallFreeRange(sim, pos.x, pos.z, dirX, dirZ, def.range);
    const targets: { e: Entity; along: number }[] = [];
    for (const e of sim.world.query(Enemy, Position, Body)) {
      const eb = e.get(Body);
      if (!eb) continue;
      const ep = must(e.get(Position));
      const { dist, along } = distanceToRaySegment(ep.x, ep.z, pos.x, pos.z, dirX, dirZ, effRange);
      if (dist <= eb.radius + def.arc) {
        targets.push({ e, along });
      }
    }
    targets.sort((a, b) => a.along - b.along);
    for (const t of targets) {
      if (!sim.world.has(t.e) || !t.e.has(Enemy)) continue;
      applyEnemySkillHit(sim, loadout, slot, def, t.e, rawDamage, dirX, dirZ, out);
    }
    if (sim.provingBay) {
      const provingTargets = sim.provingBay.targets
        .map((target) => ({
          target,
          ...distanceToRaySegment(target.x, target.z, pos.x, pos.z, dirX, dirZ, effRange),
        }))
        .filter((entry) => entry.dist <= entry.target.radius + def.arc)
        .sort((a, b) => a.along - b.along);
      for (const entry of provingTargets) {
        applyProvingSkillHit(sim, loadout, slot, def, entry.target, rawDamage, out);
      }
    }
    for (const prop of propsInArc(sim, pos.x, pos.z, angle, 0.35, effRange)) {
      damageProp(sim, prop, rawDamage);
    }
    if (def.paint !== Paint.NONE) {
      splatArc(sim, pos.x, pos.z, Math.min(effRange, 3.2), angle - 0.15, 0.3, def.paint);
    }
    return;
  }

  // Radial or cone area delivery.
  if (def.paint !== Paint.NONE) {
    if (def.delivery === 'cone') {
      const width = Math.min(def.arc, Math.PI * 2 - 0.01);
      splatArc(sim, pos.x, pos.z, def.range * 0.75, angle - width / 2, width, def.paint);
    } else {
      splatBlob(sim, pos.x, pos.z, Math.min(2.2, def.range * 0.55), def.paint, angle);
    }
  }

  for (const e of [...sim.world.query(Enemy, Position, Body)]) {
    const eb = e.get(Body);
    if (!eb) continue;
    const ep = must(e.get(Position));
    const dx = ep.x - pos.x;
    const dz = ep.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > def.range + eb.radius) continue;
    if (def.arc < Math.PI * 2 && d > 1e-6) {
      const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
      if (da > def.arc / 2 + Math.asin(Math.min(1, eb.radius / d))) continue;
    }
    const len = d || 1;
    applyEnemySkillHit(sim, loadout, slot, def, e, rawDamage, dx / len, dz / len, out);
  }
  if (sim.provingBay) {
    for (const target of sim.provingBay.targets) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > def.range + target.radius) continue;
      if (def.arc < Math.PI * 2 && d > 1e-6) {
        const da = Math.abs(angleDiff(Math.atan2(dx, dz), angle));
        if (da > def.arc / 2 + Math.asin(Math.min(1, target.radius / d))) continue;
      }
      applyProvingSkillHit(sim, loadout, slot, def, target, rawDamage, out);
    }
  }
  for (const prop of propsInArc(sim, pos.x, pos.z, angle, def.arc, def.range)) {
    damageProp(sim, prop, rawDamage);
  }
}

function tickSlotCooldown(
  sim: SimInternal,
  slotIndex: SkillSlotIndex,
  s: SkillSlotState,
  out: SkillEvent[],
): void {
  if (!s.skillId) return;
  const def = SKILL_DEFS[s.skillId];
  if (s.charges >= s.maxCharges) {
    s.cooldownSteps = 0;
    s.rechargeSteps = 0;
    return;
  }
  if (s.rechargeSteps > 0) {
    s.rechargeSteps -= 1;
  }
  if (s.rechargeSteps <= 0) {
    const wasEmpty = s.charges === 0;
    s.charges = Math.min(s.maxCharges, s.charges + 1);
    s.cooldownSteps = 0;
    s.rechargeSteps = s.charges < s.maxCharges ? scaledCooldownSteps(sim, def.cooldownSteps) : 0;
    if (wasEmpty) {
      out.push({
        type: 'skillReady',
        slot: slotIndex,
        skillId: s.skillId,
        charges: s.charges,
        maxCharges: s.maxCharges,
      });
    }
    return;
  }
  s.cooldownSteps = s.charges === 0 ? s.rechargeSteps : 0;
}

function advanceActiveSlot(sim: SimInternal, loadout: SkillLoadoutState, out: SkillEvent[]): void {
  if (!isValidSlotIndex(loadout.activeSlot)) return;
  const slotIdx = loadout.activeSlot;
  const s = loadout.slots[slotIdx];
  if (!s.skillId || s.phase === 'idle') {
    loadout.activeSlot = -1;
    loadout.hitEntities = [];
    return;
  }
  const def = SKILL_DEFS[s.skillId];
  s.phaseSteps += 1;

  if (s.phase === 'windup') {
    if (s.phaseSteps < def.windupSteps) return;
    s.phase = 'active';
    s.phaseSteps = 0;
    executeSkillActiveStep(sim, loadout, slotIdx, s, def, out);
    return;
  }

  if (s.phase === 'active') {
    if (s.phaseSteps < def.activeSteps) {
      executeSkillActiveStep(sim, loadout, slotIdx, s, def, out);
      return;
    }
    s.channeling = false;
    if (def.recoverySteps > 0) {
      s.phase = 'recovery';
      s.phaseSteps = 0;
      return;
    }
    s.phase = 'idle';
    s.phaseSteps = 0;
    loadout.activeSlot = -1;
    loadout.hitEntities = [];
    return;
  }

  if (s.phase === 'recovery') {
    if (s.phaseSteps >= def.recoverySteps) {
      s.phase = 'idle';
      s.phaseSteps = 0;
      s.channeling = false;
      loadout.activeSlot = -1;
      loadout.hitEntities = [];
    }
  }
}

const worldSkillLoadouts = new WeakMap<object, SkillLoadoutState>();

/** Returns the per-world active skill loadout state, initializing it on first access. */
export function getSkillLoadout(sim: Sim): SkillLoadoutState {
  let loadout = worldSkillLoadouts.get(sim.world);
  if (!loadout) {
    loadout = createSkillLoadout();
    worldSkillLoadouts.set(sim.world, loadout);
  }
  return loadout;
}

/** Finds the equipped item or socket source currently granting `skillId`, if any. */
export function findGrantedSkillSource(
  equipped: EquippedItemsMap,
  skillId: SkillId,
): { sourceItemId: number; sourceSlot: SkillSourceSlot; itemName?: string } | null {
  for (const g of collectGrantedSkills(equipped)) {
    if (g.skillId === skillId) {
      return { sourceItemId: g.sourceItemId, sourceSlot: g.sourceSlot, itemName: g.itemName };
    }
  }
  return null;
}

const SOURCE_SLOT_LABEL: Readonly<Record<SkillSourceSlot, string>> = Object.freeze({
  weapon: 'Equipped Weapon',
  head: 'Equipped Headgear',
  chest: 'Equipped Rig Frame',
  gloves: 'Equipped Gloves',
  boots: 'Equipped Boots',
  lanyard: 'Equipped Lanyard',
  lens: 'Socketed Lens',
  cue: 'Socketed Cue Core',
});

/**
 * Pure eligibility evaluation for a skill against a given character level, active Chassis Profile,
 * and currently equipped items/sockets.
 */
export function resolveSkillEligibilityFromContext(
  skillId: string,
  ctx: {
    readonly characterLevel: number;
    readonly chassisProfileId: ChassisProfileId;
    readonly equipped: EquippedItemsMap;
  },
): SkillEligibilityResult {
  if (!isSkillId(skillId)) {
    return {
      eligible: false,
      source: 'locked',
      reason: `Unknown skill: ${skillId}`,
    };
  }
  const def = SKILL_DEFS[skillId];
  const itemGrant = findGrantedSkillSource(ctx.equipped, skillId);
  if (itemGrant) {
    const slotLabel = SOURCE_SLOT_LABEL[itemGrant.sourceSlot];
    const itemName = itemGrant.itemName?.trim() || slotLabel;
    return {
      eligible: true,
      source: 'item',
      itemName,
      sourceItemId: itemGrant.sourceItemId,
      sourceSlot: itemGrant.sourceSlot,
      sourceLabel: itemGrant.itemName ? `${slotLabel}: ${itemGrant.itemName}` : slotLabel,
    };
  }

  const profileDef = CHASSIS_PROFILES[ctx.chassisProfileId];
  const chassisGrants = CHASSIS_SKILL_UNLOCKS[ctx.chassisProfileId];
  const chassisGrant = chassisGrants.find((entry) => entry.skillId === skillId);
  if (chassisGrant) {
    const level = normalizeCharacterLevel(ctx.characterLevel);
    if (level >= chassisGrant.unlockLevel) {
      return {
        eligible: true,
        source: 'chassis',
        unlockLevel: chassisGrant.unlockLevel,
        sourceItemId: null,
        sourceSlot: null,
        sourceLabel: `Chassis: ${profileDef.name}`,
        profileId: ctx.chassisProfileId,
      };
    }
    return {
      eligible: false,
      source: 'locked',
      unlockLevel: chassisGrant.unlockLevel,
      reason: `Requires Level ${chassisGrant.unlockLevel} (${profileDef.name})`,
      sourceItemId: null,
      sourceSlot: null,
      sourceLabel: `Chassis: ${profileDef.name}`,
      profileId: ctx.chassisProfileId,
    };
  }

  return {
    eligible: false,
    source: 'locked',
    reason: `Requires equipped gear or socket granting ${def.name}`,
    sourceItemId: null,
    sourceSlot: null,
    sourceLabel: 'Item-Granted',
  };
}

/**
 * Pure simulation helper determining whether `skillId` is eligible to bind for `sim`
 * (either via the active Chassis Profile at the player's current level or via equipped gear/sockets).
 */
export function resolveSkillEligibility(sim: Sim, skillId: string): SkillEligibilityResult {
  const level = sim.world.get(Run)?.level ?? 1;
  const inv = sim.world.get(Inventory);
  const equipped = (inv?.equipped ?? {}) as unknown as EquippedItemsMap;
  const chassisProfileId = getActiveChassisProfile(sim);
  return resolveSkillEligibilityFromContext(skillId, {
    characterLevel: level,
    chassisProfileId,
    equipped,
  });
}

/** True for a slot bound from a chassis (no source item) that the active chassis does not offer. */
function isForeignChassisSlot(sim: Sim, s: SkillSlotState): boolean {
  if (s.skillId === null || s.sourceItemId !== null || s.sourceSlot !== null) return false;
  const active = getActiveChassisProfile(sim);
  const offers = (id: ChassisProfileId) => CHASSIS_SKILL_UNLOCKS[id].some((g) => g.skillId === s.skillId);
  return !offers(active) && CHASSIS_PROFILE_IDS.some(offers);
}

/**
 * Empties every slot that holds a skill of another chassis, cancelling it if it is mid-cast. Skills
 * that equipped gear grants stay, also when they had been bound from the old chassis.
 */
export function dropForeignChassisSkills(sim: Sim): void {
  const loadout = getSkillLoadout(sim);
  const equipped = (sim.world.get(Inventory)?.equipped ?? {}) as unknown as EquippedItemsMap;
  for (let i = 0; i < SLOT_COUNT; i++) {
    const s = loadout.slots[i as SkillSlotIndex];
    if (!isForeignChassisSlot(sim, s) || s.skillId === null) continue;
    const grant = findGrantedSkillSource(equipped, s.skillId);
    if (grant) {
      s.sourceItemId = grant.sourceItemId;
      s.sourceSlot = grant.sourceSlot;
    } else {
      clearSlot(loadout, i as SkillSlotIndex);
    }
  }
}

/** Lists all defined active skills alongside their current eligibility for `sim`. */
export function listSkillPool(sim: Sim): SkillPoolEntry[] {
  const out: SkillPoolEntry[] = [];
  for (const id of Object.keys(SKILL_DEFS) as SkillId[]) {
    out.push({
      skillId: id,
      def: SKILL_DEFS[id],
      eligibility: resolveSkillEligibility(sim, id),
    });
  }
  return out;
}

/**
 * Pure simulation command helper: assigns an eligible skill (or `null` to clear) to hotbar slot `0..3`.
 * Auto-swaps if the skill is already bound in another slot. Rejects ineligible skills cleanly without mutating state.
 */
export function assignSkillToSlot(
  sim: Sim,
  slotIndex: SkillSlotIndex | number,
  skillId: SkillId | string | null,
): boolean {
  if (!isValidSlotIndex(slotIndex)) return false;
  const loadout = getSkillLoadout(sim);
  if (skillId === null) {
    return assignSkill(loadout, slotIndex, null);
  }
  const elig = resolveSkillEligibility(sim, skillId);
  if (!elig.eligible || !isSkillId(skillId)) {
    return false;
  }
  return assignSkill(loadout, slotIndex, skillId, {
    sourceItemId: elig.sourceItemId ?? null,
    sourceSlot: elig.sourceSlot ?? null,
  });
}

/** Serializes the active 1-4 skill hotbar bindings into a plain 4-tuple for save persistence. */
export function serializeSkillLoadout(sim: Sim): SkillLoadoutSaveSlots {
  const loadout = getSkillLoadout(sim);
  return [
    loadout.slots[0].skillId,
    loadout.slots[1].skillId,
    loadout.slots[2].skillId,
    loadout.slots[3].skillId,
  ];
}

/**
 * Restores persisted 1-4 skill slot bindings onto `sim`, re-validating every slot against
 * current equipped gear and Chassis Profile unlock level so stale or tampered bindings are cleared safely.
 * If `slots` is null/undefined, falls back to syncing equipped item-granted skills.
 */
export function applySkillLoadoutSave(
  sim: Sim,
  slots: readonly (string | null)[] | null | undefined,
): SkillLoadoutSaveSlots {
  const loadout = getSkillLoadout(sim);
  cancelActiveSkill(loadout);
  for (let i = 0; i < SLOT_COUNT; i++) {
    loadout.slots[i as SkillSlotIndex] = emptySkillSlot();
  }
  if (!slots) {
    const inv = sim.world.get(Inventory);
    if (inv) {
      syncGrantedSkills(loadout, inv.equipped as unknown as EquippedItemsMap);
    }
    return serializeSkillLoadout(sim);
  }
  const seen = new Set<SkillId>();
  for (let i = 0; i < SLOT_COUNT; i++) {
    const raw = slots[i];
    if (typeof raw !== 'string' || !isSkillId(raw) || seen.has(raw)) continue;
    const elig = resolveSkillEligibility(sim, raw);
    if (!elig.eligible) continue;
    seen.add(raw);
    assignSkill(loadout, i as SkillSlotIndex, raw, {
      sourceItemId: elig.sourceItemId ?? null,
      sourceSlot: elig.sourceSlot ?? null,
    });
  }
  return serializeSkillLoadout(sim);
}

/** Cancels any in-progress active skill cast without clearing slot bindings or cooldowns. */
export function cancelActiveSkill(loadout: SkillLoadoutState): void {
  if (isValidSlotIndex(loadout.activeSlot)) {
    const active = loadout.slots[loadout.activeSlot];
    active.phase = 'idle';
    active.phaseSteps = 0;
    active.channeling = false;
  }
  loadout.activeSlot = -1;
  loadout.hitEntities = [];
}

/**
 * Advances cooldowns, multi-charge recharge, active skill phases (`windup` -> `active` -> `recovery`),
 * dodge cancellations, and new `skill1`..`skill4` casts for one fixed `1/60 s` simulation step.
 */
export function skillsStep(
  sim: SimInternal,
  loadout: SkillLoadoutState,
  actions: SkillActions,
): SkillEvent[] {
  const events: SkillEvent[] = [];
  const pe = sim.player;
  if (!pe) return events;

  const r = run(sim.world);
  const P = must(pe.get(Player));
  if (r.flow === 'dead' || P.state === 'dead') {
    cancelActiveSkill(loadout);
    return events;
  }

  // 1. Tick cooldowns and charge recharges on all slots before accepting new casts.
  for (let i = 0; i < SLOT_COUNT; i++) {
    tickSlotCooldown(sim, i as SkillSlotIndex, loadout.slots[i as SkillSlotIndex], events);
  }

  // 2. Dodge-cancel active skill if requested (or if player already entered dodge state).
  if (isValidSlotIndex(loadout.activeSlot) && (actions.dodge || P.state === 'dodge')) {
    cancelSkillOnDodge(loadout);
  }

  // 3. Advance active skill phase.
  advanceActiveSlot(sim, loadout, events);

  // 4. Process hotbar cast intents 1..4 in deterministic order.
  const pressed: readonly [
    boolean | undefined,
    boolean | undefined,
    boolean | undefined,
    boolean | undefined,
  ] = [actions.skill1, actions.skill2, actions.skill3, actions.skill4];
  for (let i = 0; i < SLOT_COUNT; i++) {
    if (!pressed[i]) continue;
    const castEv = castSkillSlot(sim, loadout, i as SkillSlotIndex, actions);
    if (castEv) {
      events.push(castEv);
      break;
    }
  }

  return events;
}
