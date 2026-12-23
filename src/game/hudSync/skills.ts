/** The skill bar: rebuilt when energy, level, chassis, worn items or the state of a slot changes. */
import type { TraitRecord } from 'koota';
import { ITEM_SLOTS, type ItemSlot } from '../../sim/items';
import type { Sim } from '../../sim/sim';
import type { ChassisProfileId } from '../../sim/systems/chassisProfiles';
import {
  getSkillLoadout,
  listSkillPool,
  type SkillEligibilityResult,
  type SkillGrantingItem,
  type SkillLoadoutState,
  syncGrantedSkills,
} from '../../sim/systems/skills';
import type { Inventory } from '../../sim/traits';
import type { SkillBarViewModel } from '../hud/skillBarModel';

type Equipped = TraitRecord<typeof Inventory>['equipped'];

export type SkillsView = SkillBarViewModel & {
  readonly chassisProfileId: ChassisProfileId;
  readonly eligibilityBySkillId: Readonly<Record<string, SkillEligibilityResult>>;
};

const slotsKey = (loadout: SkillLoadoutState): string =>
  `${loadout.activeSlot}|${loadout.slots
    .map(
      (s) =>
        `${s.skillId ?? ''}:${s.sourceItemId ?? ''}:${s.sourceSlot ?? ''}:${s.charges}/${s.maxCharges}:${s.cooldownSteps}:${s.rechargeSteps}:${s.phase}:${s.channeling ? 1 : 0}`,
    )
    .join(',')}`;

export function createSkillsFeed() {
  let view: SkillsView | null = null;
  /** Item, lens and cue id per slot. */
  const gearIds = new Int32Array(ITEM_SLOTS.length * 3).fill(-1);
  let lastEnergy = Number.NaN;
  let lastSlots = '';
  let lastLevel = -1;
  let lastChassis: ChassisProfileId | null = null;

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

  return {
    read(
      sim: Sim,
      equipped: Equipped,
      energy: number,
      level: number,
      chassisProfileId: ChassisProfileId,
    ): SkillsView | null {
      const loadout = getSkillLoadout(sim);
      const first = !view;
      const newGear = gearChanged(equipped) || first;
      const slots = slotsKey(loadout);
      if (
        !newGear &&
        lastEnergy === energy &&
        lastSlots === slots &&
        lastLevel === level &&
        lastChassis === chassisProfileId
      ) {
        return view;
      }
      lastEnergy = energy;
      lastSlots = slots;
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
      const eligibilityBySkillId: Record<string, SkillEligibilityResult> = {};
      for (const entry of listSkillPool(sim)) {
        eligibilityBySkillId[entry.skillId] = entry.eligibility;
      }
      view = {
        slots: copy.slots,
        energy,
        activeSlot: copy.activeSlot,
        equipped,
        chassisProfileId,
        eligibilityBySkillId,
      };
      return view;
    },
    reset(): void {
      gearIds.fill(-1);
      lastEnergy = Number.NaN;
      lastSlots = '';
      lastLevel = -1;
      lastChassis = null;
      view = null;
    },
  };
}
