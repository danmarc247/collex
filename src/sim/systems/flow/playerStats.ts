import {
  combatDownsides,
  conditionalStats,
  ITEM_SLOTS,
  type ItemSlot,
  itemEffects,
  STAT_KEYS,
  type Stats,
} from '../../items';
import { PLAYER, RIFLE_STILL } from '../../tuning';
import { Body, Facing, Health, IsPlayer, Player, Position, PrevPosition, Velocity } from '../../world/traits';
import { equipmentSheet } from '../buildSheet';
import { getActiveChassisProfile, syncChassisProfileStats } from '../chassisProfiles';
import { addStats, inventory, must, run, type SimInternal } from '../internal';
import { maxHpFor } from '../rating';
import { type EquippedItemsMap, getSkillLoadout, syncGrantedSkills } from '../skills';
import {
  getPassiveSkillsState,
  type PassiveGrantItemLike,
  recomputePassiveUnlocks,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from '../survivalPassives';
import { holdSwing } from '../swingWeapon';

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

/** Whether the weapon slot holds another item than the current sheet was built with. */
function weaponChanged(sim: SimInternal): boolean {
  const snap = equipmentSnapshots.get(sim.world);
  return !!snap && snap.items[ITEM_SLOTS.indexOf('weapon')] !== inventory(sim.world).equipped.weapon;
}

/** Updates survival passive unlocks when player level changes without resetting `sim.p.effects` or custom stats. */
export function syncPassivesForLevel(sim: SimInternal): void {
  const snap = equipmentSnapshots.get(sim.world);
  const level = run(sim.world).level;
  if (snap && snap.level === level) return;
  syncChassisProfileStats(sim);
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
  const prevEnergyMax = P.energyMax;
  P.energyMax = PLAYER.baseEnergy + (sim.p.stats.caffeine ?? 0);
  P.energy =
    P.energy >= prevEnergyMax && P.energyMax > prevEnergyMax ? P.energyMax : Math.min(P.energy, P.energyMax);
  pe.set(Player, P);
  const h = must(pe.get(Health));
  const max = maxHpFor(level, sim.p.stats.retention ?? 0);
  if (max !== h.max) {
    const hp = h.hp > 0 ? (h.hp >= h.max && max > h.max ? max : Math.min(max, Math.max(1, h.hp))) : 0;
    pe.set(Health, { hp, max });
  }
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
  if (weaponChanged(sim)) holdSwing(sim);
  sim.p.stats = equipmentSheet(inv.equipped, inv.sovereignCatalysts);
  syncChassisProfileStats(sim);
  const eq = inv.equipped;
  sim.p.cond = {
    elite: conditionalStats(eq, { targetElite: true }),
    staggered: conditionalStats(eq, { targetStaggered: true }),
    still: conditionalStats(eq, { weaponClass: 'rifle', stillSteps: RIFLE_STILL.fullSteps }),
    paint: conditionalStats(eq, { inPaint: true }),
    dodge: conditionalStats(eq, { stepsSinceDodge: 0 }),
  };
  sim.p.downsides = combatDownsides(eq);
  // Frame conditions on the sheet: an open after-dodge window carries over to the new sheet.
  if (sim.p.dodgeBonus) addStats(sim.p.stats, sim.p.cond.dodge, 1);
  const passiveState = getPassiveSkillsState(sim);
  const passiveBonus = recomputePassiveUnlocks(passiveState, {
    equipped: eq as unknown as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>,
    level: run(sim.world).level,
    explicit: collectExplicitPassives(sim),
    targetStats: sim.p.stats,
  });
  syncGrantedSkills(getSkillLoadout(sim), eq as unknown as EquippedItemsMap, {
    chassisProfileId: getActiveChassisProfile(sim),
    characterLevel: run(sim.world).level,
  });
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
    // Changing equipment never heals an injured player (spec level-persistence
    // "Equipping does not heal"), while a full-health player stays at full health when
    // retention raises the maximum (spec rulebook "Health rises with retention").
    const hp = h.hp > 0 ? (h.hp >= h.max && max > h.max ? max : Math.min(max, Math.max(1, h.hp))) : 0;
    pe.set(Health, { hp, max });
  }
}
