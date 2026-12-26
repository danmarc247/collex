/** The skill bar: rebuilt when energy, level, chassis, worn items or the state of a slot changes. */
import type { TraitRecord } from 'koota';
import { ITEM_SLOTS, type ItemSlot } from '../../sim/items';
import {
  type ChassisProfileId,
  getSkillLoadout,
  listSkillPool,
  type SkillEligibilityResult,
  type SkillGrantingItem,
  type SkillLoadoutState,
  syncGrantedSkills,
} from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { Inventory } from '../../sim/world/traits';
import type { SkillBarViewModel } from '../contracts/skillBarModel';

type Equipped = TraitRecord<typeof Inventory>['equipped'];

export type SkillsView = SkillBarViewModel & {
  readonly chassisProfileId: ChassisProfileId;
  readonly eligibilityBySkillId: Readonly<Record<string, SkillEligibilityResult>>;
};

interface CachedSlot {
  skillId: SkillLoadoutState['slots'][number]['skillId'];
  sourceItemId: SkillLoadoutState['slots'][number]['sourceItemId'];
  sourceSlot: SkillLoadoutState['slots'][number]['sourceSlot'];
  charges: number;
  maxCharges: number;
  cooldownSteps: number;
  rechargeSteps: number;
  phase: SkillLoadoutState['slots'][number]['phase'] | null;
  channeling: boolean;
}

const emptyCachedSlot = (): CachedSlot => ({
  skillId: null,
  sourceItemId: null,
  sourceSlot: null,
  charges: -1,
  maxCharges: -1,
  cooldownSteps: -1,
  rechargeSteps: -1,
  phase: null,
  channeling: false,
});

export function createSkillsFeed() {
  let view: SkillsView | null = null;
  /** Item, lens and cue id per slot. */
  const gearIds = new Int32Array(ITEM_SLOTS.length * 3).fill(-1);
  const cachedSlots: [CachedSlot, CachedSlot, CachedSlot, CachedSlot] = [
    emptyCachedSlot(),
    emptyCachedSlot(),
    emptyCachedSlot(),
    emptyCachedSlot(),
  ];
  let slotsInitialized = false;
  let lastActiveSlot = -1;
  let lastEnergy = Number.NaN;
  let lastLevel = -1;
  let lastChassis: ChassisProfileId | null = null;
  let cachedEligibility: Readonly<Record<string, SkillEligibilityResult>> | null = null;

  /** Notes the worn items and sockets; true when one of them is another than last time. */
  const gearChanged = (equipped: Equipped): boolean => {
    let changed = false;
    for (let i = 0; i < ITEM_SLOTS.length; i++) {
      const slot = ITEM_SLOTS[i];
      if (!slot) continue;
      const item = equipped[slot];
      const id0 = item?.id ?? 0;
      const id1 = item?.sockets?.lens?.id ?? 0;
      const id2 = item?.sockets?.cue?.id ?? 0;
      const base = i * 3;
      if (gearIds[base] !== id0 || gearIds[base + 1] !== id1 || gearIds[base + 2] !== id2) {
        gearIds[base] = id0;
        gearIds[base + 1] = id1;
        gearIds[base + 2] = id2;
        changed = true;
      }
    }
    return changed;
  };

  /** Compares scalar slot fields directly against cachedSlots without allocating. */
  const slotsChanged = (loadout: SkillLoadoutState): boolean => {
    let changed = !slotsInitialized || lastActiveSlot !== loadout.activeSlot;
    slotsInitialized = true;
    lastActiveSlot = loadout.activeSlot;
    for (let i = 0; i < 4; i++) {
      const s = loadout.slots[i];
      const c = cachedSlots[i];
      if (!s || !c) continue;
      if (
        c.skillId !== s.skillId ||
        c.sourceItemId !== s.sourceItemId ||
        c.sourceSlot !== s.sourceSlot ||
        c.charges !== s.charges ||
        c.maxCharges !== s.maxCharges ||
        c.cooldownSteps !== s.cooldownSteps ||
        c.rechargeSteps !== s.rechargeSteps ||
        c.phase !== s.phase ||
        c.channeling !== s.channeling
      ) {
        c.skillId = s.skillId;
        c.sourceItemId = s.sourceItemId;
        c.sourceSlot = s.sourceSlot;
        c.charges = s.charges;
        c.maxCharges = s.maxCharges;
        c.cooldownSteps = s.cooldownSteps;
        c.rechargeSteps = s.rechargeSteps;
        c.phase = s.phase;
        c.channeling = s.channeling;
        changed = true;
      }
    }
    return changed;
  };

  return {
    read(
      sim: Sim,
      equipped: Equipped,
      energy: number,
      level: number,
      chassisProfileId: ChassisProfileId,
    ): SkillsView | null {
      const loadout = getSkillLoadout(sim);
      const quantizedEnergy = Number.isFinite(energy) ? Math.floor(energy) : 0;
      const first = !view;
      const newGear = gearChanged(equipped) || first;
      const newSlots = slotsChanged(loadout);
      if (
        !newGear &&
        !newSlots &&
        lastEnergy === quantizedEnergy &&
        lastLevel === level &&
        lastChassis === chassisProfileId
      ) {
        return view;
      }
      const poolDirty =
        !cachedEligibility || newGear || lastLevel !== level || lastChassis !== chassisProfileId;
      lastEnergy = quantizedEnergy;
      lastLevel = level;
      lastChassis = chassisProfileId;
      // A copy: the HUD must not see later changes, and granting skills must not touch the simulation.
      const copy: SkillLoadoutState = {
        slots: [
          { ...loadout.slots[0] },
          { ...loadout.slots[1] },
          { ...loadout.slots[2] },
          { ...loadout.slots[3] },
        ],
        activeSlot: loadout.activeSlot,
        castAngle: loadout.castAngle,
        hitEntities: [],
      };
      if (newGear) {
        syncGrantedSkills(copy, equipped as unknown as Record<ItemSlot, SkillGrantingItem | null>);
      }
      if (poolDirty) {
        const nextEligibility: Record<string, SkillEligibilityResult> = {};
        const pool = listSkillPool(sim);
        for (let i = 0; i < pool.length; i++) {
          const entry = pool[i];
          if (entry) nextEligibility[entry.skillId] = entry.eligibility;
        }
        cachedEligibility = nextEligibility;
      }
      view = {
        slots: copy.slots,
        energy: quantizedEnergy,
        activeSlot: copy.activeSlot,
        equipped,
        chassisProfileId,
        eligibilityBySkillId: cachedEligibility as Readonly<Record<string, SkillEligibilityResult>>,
      };
      return view;
    },
    reset(): void {
      gearIds.fill(-1);
      slotsInitialized = false;
      lastActiveSlot = -1;
      lastEnergy = Number.NaN;
      lastLevel = -1;
      lastChassis = null;
      cachedEligibility = null;
      view = null;
    },
  };
}
