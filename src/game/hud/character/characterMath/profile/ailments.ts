/** Ailment section: resistances, buildup, running ailments and Thermal Grounding. */

import {
  AILMENT_DEFS,
  AILMENT_IDS,
  AILMENT_RESIST_BOUNDS,
  type AilmentId,
  type AilmentState,
  ailmentHealMult,
  ailmentIncomingDamageMult,
} from '../../../../../sim/systems/ailments';
import { PASSIVE_DEFS, type PassiveSkillsState } from '../../../../../sim/systems/survivalPassives';
import type { Equipped } from '../equipping';
import { fmt1 } from '../format';
import { clampNum, finiteOrZero, STEPS_PER_SECOND } from '../numbers';
import { collectEquippedResistance } from './equippedStats';
import { AILMENT_LABELS } from './labels.data';
import type { AilmentMasteryEntry, CombatProfileInput, ResistanceSummary } from './types';

/** Everything the profile knows about ailments; the other sections read what they need from it. */
export interface AilmentNumbers {
  readonly resistances: Record<AilmentId, ResistanceSummary>;
  readonly ailments: Record<AilmentId, AilmentMasteryEntry>;
  readonly activeCount: number;
  readonly dominantAilment: AilmentId | null;
  /** True while any ailment runs or builds up. */
  readonly anyPressure: boolean;
  readonly incomingDamageMult: number;
  readonly healMult: number;
  readonly grounding: ThermalGrounding;
}

export interface ThermalGrounding {
  readonly active: boolean;
  readonly buildupMult: number;
  readonly dotMult: number;
}

function thermalGrounding(passives: PassiveSkillsState): ThermalGrounding {
  const active = passives.unlocked.thermal_grounding;
  return {
    active,
    buildupMult: active ? PASSIVE_DEFS.thermal_grounding.buildupMult : 1,
    dotMult: active ? PASSIVE_DEFS.thermal_grounding.dotMult : 1,
  };
}

/** Resistance from the explicit override, else the given sheet, else the equipment. */
function resistanceOf(input: CombatProfileInput, equipped: Equipped, id: AilmentId): ResistanceSummary {
  const def = AILMENT_DEFS[id];
  const override = input.resistances?.[id];
  const rawPct =
    override !== undefined
      ? override
      : input.stats
        ? finiteOrZero(input.stats[def.resistStat])
        : collectEquippedResistance(equipped, def.resistStat);
  const buildupMult = clampNum(
    1 - rawPct / 100,
    AILMENT_RESIST_BOUNDS.minMult,
    AILMENT_RESIST_BOUNDS.maxMult,
  );
  return {
    id,
    label: AILMENT_LABELS[id],
    statKey: def.resistStat,
    rawPct,
    effectivePct: (1 - buildupMult) * 100,
    buildupMult,
    capPct: (1 - AILMENT_RESIST_BOUNDS.minMult) * 100,
    formula: `${AILMENT_LABELS[id]} Buildup = clamp(1 - ${fmt1(rawPct)}% / 100, ${AILMENT_RESIST_BOUNDS.minMult.toFixed(2)}, ${AILMENT_RESIST_BOUNDS.maxMult.toFixed(2)}) = ${buildupMult.toFixed(2)}×`,
  };
}

/** One ailment with its live buildup, stacks and timers. */
function masteryEntry(
  resistance: ResistanceSummary,
  ailments: CombatProfileInput['ailments'],
  grounding: ThermalGrounding,
): AilmentMasteryEntry {
  const { id, rawPct, buildupMult: resistBuildupMult } = resistance;
  const def = AILMENT_DEFS[id];
  const totalBuildupMult = resistBuildupMult * grounding.buildupMult;

  const slot = ailments?.[id];
  const isActive = Boolean(slot?.active);
  const buildup = Math.max(0, finiteOrZero(slot?.buildup));
  const threshold =
    slot && 'threshold' in slot && typeof slot.threshold === 'number' && slot.threshold > 0
      ? slot.threshold
      : def.threshold;
  const buildupPct = clampNum(Math.round((buildup / threshold) * 100), 0, 100);
  const stacks = isActive ? Math.min(def.maxStacks, Math.max(0, Math.floor(finiteOrZero(slot?.stacks)))) : 0;
  const remainingSteps = isActive ? Math.max(0, Math.floor(finiteOrZero(slot?.remainingSteps))) : 0;
  const immunitySteps = Math.max(0, Math.floor(finiteOrZero(slot?.immunitySteps)));

  return {
    id,
    label: AILMENT_LABELS[id],
    active: isActive,
    stacks,
    maxStacks: def.maxStacks,
    buildup,
    threshold,
    buildupPct,
    remainingSteps,
    remainingSec: remainingSteps / STEPS_PER_SECOND,
    immunitySteps,
    immunitySec: immunitySteps / STEPS_PER_SECOND,
    resistPct: rawPct,
    resistBuildupMult,
    thermalGroundingMult: grounding.buildupMult,
    buildupMult: totalBuildupMult,
    dotMult: grounding.dotMult,
    formula: grounding.active
      ? `${AILMENT_LABELS[id]} Buildup = ${resistBuildupMult.toFixed(2)}× × ${grounding.buildupMult.toFixed(2)} (GND) = ${totalBuildupMult.toFixed(2)}×`
      : resistance.formula,
  };
}

export function ailmentNumbers(
  input: CombatProfileInput,
  equipped: Equipped,
  passives: PassiveSkillsState,
): AilmentNumbers {
  const grounding = thermalGrounding(passives);
  const resistances = {} as Record<AilmentId, ResistanceSummary>;
  const ailments = {} as Record<AilmentId, AilmentMasteryEntry>;
  let activeCount = 0;
  let anyPressure = false;
  let dominantAilment: AilmentId | null = null;
  let dominantScore = -1;

  for (const id of AILMENT_IDS) {
    const resistance = resistanceOf(input, equipped, id);
    const entry = masteryEntry(resistance, input.ailments, grounding);
    resistances[id] = resistance;
    ailments[id] = entry;

    if (entry.active) activeCount++;
    if (!entry.active && entry.buildup <= 0) continue;
    anyPressure = true;
    // A running ailment always outranks one that only builds up; the first of equals stays.
    const score = entry.active ? 1000 + entry.stacks * 100 + entry.remainingSteps : entry.buildupPct;
    if (score > dominantScore) {
      dominantScore = score;
      dominantAilment = id;
    }
  }

  return {
    resistances,
    ailments,
    activeCount,
    dominantAilment,
    anyPressure,
    incomingDamageMult: input.ailments ? ailmentIncomingDamageMult(input.ailments as AilmentState) : 1,
    healMult: input.ailments ? ailmentHealMult(input.ailments as AilmentState) : 1,
    grounding,
  };
}
