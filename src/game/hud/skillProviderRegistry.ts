/**
 * Extensible Skill Category & Augmentation Modifier Provider Registry (`src/game/hud/skillProviderRegistry.ts`).
 *
 * Allows future passive trees, rune-style skill augmentations, and expansion skill packs
 * to plug cleanly into the Skill Loadout Configurator without editing core panel code.
 */

import { Paint, type PaintId } from '../../shared/worldVocab';
import { ailmentText } from '../../sim/systems/ailmentTexts';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  computeChassisProfileModifiers,
} from '../../sim/systems/chassisProfiles';
import type { LoadoutCatalysts } from '../../sim/systems/loadoutPreview';
import { skillAilments } from '../../sim/systems/playerAilments';
import {
  CHASSIS_SKILL_UNLOCKS,
  type EquippedItemsMap,
  resolveSkillEligibilityFromContext,
  SKILL_DEFS,
  type SkillDef,
  type SkillEligibilityResult,
  type SkillId,
} from '../../sim/systems/skills';

export interface SkillAugmentationNode {
  readonly id: string;
  readonly name: string;
  readonly source: 'chassis' | 'passive' | 'rune' | 'gear' | (string & {});
  readonly active: boolean;
  readonly unlockHint?: string;
  readonly summary: string;
}

export interface SkillCatalogItem {
  readonly skillId: string;
  readonly name: string;
  readonly description: string;
  readonly glyph: string;
  readonly categoryId: string;
  readonly eligible: boolean;
  readonly source: 'chassis' | 'item' | 'locked' | (string & {});
  readonly reason?: string;
  readonly unlockLevel?: number;
  readonly itemName?: string;
  readonly sourceLabel?: string;
  readonly energyCost: number;
  readonly cooldownSteps: number;
  readonly maxCharges: number;
  readonly range: number;
  readonly aoeRadius?: number;
  readonly damageMult: number;
  readonly delivery: string;
  readonly dodgeCancelable: boolean;
  readonly tags: readonly string[];
  readonly paintTag: string;
}

export interface SkillProviderContext {
  readonly characterLevel: number;
  readonly chassisProfileId: ChassisProfileId;
  readonly equipped: EquippedItemsMap;
  readonly sovereignCatalysts?: LoadoutCatalysts;
  readonly boundSlots: readonly (string | null)[];
  readonly eligibilityBySkillId?: Readonly<Record<string, SkillEligibilityResult>>;
}

export interface SkillCategoryProvider {
  readonly id: string;
  readonly label: string;
  readonly order: number;
  readonly description?: string;
  getSkills(ctx: SkillProviderContext): readonly SkillCatalogItem[];
}

export interface SkillModifierProvider {
  readonly id: string;
  readonly order: number;
  getModifiers(skillId: string, ctx: SkillProviderContext): readonly SkillAugmentationNode[];
}

export interface ResolvedSkillCategory {
  readonly id: string;
  readonly label: string;
  readonly order: number;
  readonly description?: string;
  readonly skills: readonly SkillCatalogItem[];
}

const PAINT_LABELS: Readonly<Record<PaintId, string>> = Object.freeze({
  [Paint.NONE]: 'NONE',
  [Paint.CYAN]: 'CYAN',
  [Paint.CRIMSON]: 'CRIMSON',
  [Paint.OCHRE]: 'OCHRE',
  [Paint.AMBER]: 'AMBER',
  [Paint.WHITE]: 'WHITE',
  [Paint.FOAM]: 'FOAM',
  [Paint.VOID]: 'VOID',
});

const SKILL_GLYPHS: Readonly<Record<SkillId, string>> = Object.freeze({
  arc_discharge: '⚡',
  pneumatic_breach: '◈',
  thread_run: '⇉',
  prism_guard: '◇',
  zero_hour: '◷',
  pale_divide: '⋙',
  event_horizon: '◎',
  phase_stitch: '↯',
  blood_orbit: '✳',
  rail_overwatch: '⌖',
  sodium_flare: '☀',
  hydraulic_surge: '»',
  rig_overclock: '⬡',
  cryo_vent: '❄',
  telemetry_ping: '◎',
  void_shutter: '◐',
  rebar_sweep: '↻',
  rail_lock: '⬢',
  return_policy: '⇄',
  slurry_trench: '◍',
  capacitor_overdrive: '✦',
});

const SKILL_TAGS: Readonly<Record<SkillId, readonly string[]>> = Object.freeze({
  arc_discharge: Object.freeze(['shock', 'radial', 'stagger']),
  pneumatic_breach: Object.freeze(['corrosive', 'cone', 'knockback']),
  thread_run: Object.freeze(['shock', 'dash']),
  prism_guard: Object.freeze(['shock', 'line']),
  zero_hour: Object.freeze(['cryo', 'radial']),
  pale_divide: Object.freeze(['burn', 'cone']),
  event_horizon: Object.freeze(['shock', 'radial']),
  phase_stitch: Object.freeze(['cryo', 'dash']),
  blood_orbit: Object.freeze(['burn', 'cone']),
  rail_overwatch: Object.freeze(['shock', 'pierce', 'precision']),
  sodium_flare: Object.freeze(['burn', 'radial', 'multi-charge']),
  hydraulic_surge: Object.freeze(['shock', 'dash', 'mobility']),
  rig_overclock: Object.freeze(['impact', 'iframes', 'shockwave']),
  cryo_vent: Object.freeze(['cryo', 'channeled', 'cone']),
  telemetry_ping: Object.freeze(['shock', 'scan', 'energy-gain']),
  void_shutter: Object.freeze(['void', 'stagger', 'multi-charge']),
  rebar_sweep: Object.freeze(['corrosive', 'heavy', 'radial']),
  rail_lock: Object.freeze(['shock', 'delayed', 'stagger']),
  return_policy: Object.freeze(['reflect', 'defence']),
  slurry_trench: Object.freeze(['corrosive', 'zone']),
  capacitor_overdrive: Object.freeze(['buff', 'mobility']),
});

export function getSkillGlyph(skillId: string): string {
  if (Object.hasOwn(SKILL_GLYPHS, skillId)) {
    return SKILL_GLYPHS[skillId as SkillId];
  }
  return '◆';
}

export function getSkillTags(skillId: string): readonly string[] {
  if (Object.hasOwn(SKILL_TAGS, skillId)) {
    return SKILL_TAGS[skillId as SkillId];
  }
  return ['active'];
}

export function getPaintTagLabel(paint: PaintId): string {
  return PAINT_LABELS[paint] ?? 'NONE';
}

function buildCatalogItemFromDef(
  def: SkillDef,
  categoryId: string,
  ctx: SkillProviderContext,
): SkillCatalogItem {
  const elig =
    ctx.eligibilityBySkillId?.[def.id] ??
    resolveSkillEligibilityFromContext(def.id, {
      characterLevel: ctx.characterLevel,
      chassisProfileId: ctx.chassisProfileId,
      equipped: ctx.equipped,
    });
  return {
    skillId: def.id,
    name: def.name,
    description: `${def.description} ${ailmentText(skillAilments(def.id))}`.trim(),
    glyph: getSkillGlyph(def.id),
    categoryId,
    eligible: elig.eligible,
    source: elig.source,
    reason: elig.reason,
    unlockLevel: elig.unlockLevel,
    itemName: elig.itemName,
    sourceLabel: elig.sourceLabel,
    energyCost: def.energyCost,
    cooldownSteps: def.cooldownSteps,
    maxCharges: def.maxCharges,
    range: def.range,
    aoeRadius: def.radius ?? (def.delivery === 'radial' ? def.range : undefined),
    damageMult: def.damageMult,
    delivery: def.delivery,
    dodgeCancelable: def.dodgeCancelable,
    tags: getSkillTags(def.id),
    paintTag: getPaintTagLabel(def.paint),
  };
}

const builtinChassisCategoryProvider: SkillCategoryProvider = {
  id: 'chassis',
  label: 'Chassis Profile',
  order: 10,
  description: 'Active skills unlocked by your active Chassis Profile and Unit Level.',
  getSkills(ctx) {
    const grants = CHASSIS_SKILL_UNLOCKS[ctx.chassisProfileId] ?? [];
    return grants.map((g) => buildCatalogItemFromDef(SKILL_DEFS[g.skillId], 'chassis', ctx));
  },
};

const builtinItemCategoryProvider: SkillCategoryProvider = {
  id: 'item_granted',
  label: 'Item-Granted',
  order: 20,
  description: 'Active skills granted by equipped gear, weapons, and socketed lenses or cue cores.',
  getSkills(ctx) {
    const chassisIds = new Set((CHASSIS_SKILL_UNLOCKS[ctx.chassisProfileId] ?? []).map((g) => g.skillId));
    const items: SkillCatalogItem[] = [];
    for (const id of Object.keys(SKILL_DEFS) as SkillId[]) {
      if (chassisIds.has(id)) continue;
      items.push(buildCatalogItemFromDef(SKILL_DEFS[id], 'item_granted', ctx));
    }
    return items;
  },
};

const builtinChassisModifierProvider: SkillModifierProvider = {
  id: 'chassis_profile_modifiers',
  order: 10,
  getModifiers(_skillId, ctx) {
    const profile = CHASSIS_PROFILES[ctx.chassisProfileId];
    if (!profile) return [];
    const mods = computeChassisProfileModifiers(ctx.chassisProfileId, ctx.characterLevel);
    return [
      {
        id: `${profile.id}:early`,
        name: profile.earlyBonus.label,
        source: 'chassis',
        active: mods.earlyBonusActive,
        summary: profile.earlyBonus.description,
      },
      {
        id: `${profile.id}:${profile.midPerk.id}`,
        name: profile.midPerk.name,
        source: 'chassis',
        active: mods.midPerkUnlocked,
        unlockHint: mods.midPerkUnlocked ? undefined : `Unlocks at Level ${profile.midPerk.unlockLevel}`,
        summary: profile.midPerk.description,
      },
      {
        id: `${profile.id}:${profile.endgameKeystone.id}`,
        name: profile.endgameKeystone.name,
        source: 'chassis',
        active: mods.endgameKeystoneUnlocked,
        unlockHint: mods.endgameKeystoneUnlocked
          ? undefined
          : `Unlocks at Level ${profile.endgameKeystone.unlockLevel}`,
        summary: profile.endgameKeystone.description,
      },
    ];
  },
};

const categoryProviders = new Map<string, SkillCategoryProvider>();
const modifierProviders = new Map<string, SkillModifierProvider>();

function installBuiltinProviders(): void {
  categoryProviders.set(builtinChassisCategoryProvider.id, builtinChassisCategoryProvider);
  categoryProviders.set(builtinItemCategoryProvider.id, builtinItemCategoryProvider);
  modifierProviders.set(builtinChassisModifierProvider.id, builtinChassisModifierProvider);
}

installBuiltinProviders();

function compareOrdered(a: { order: number; id: string }, b: { order: number; id: string }): number {
  if (a.order !== b.order) return a.order - b.order;
  return a.id.localeCompare(b.id);
}

/** Registers (or replaces by `id`) a skill category provider. Returns an unregister callback. */
export function registerSkillCategoryProvider(provider: SkillCategoryProvider): () => void {
  categoryProviders.set(provider.id, provider);
  return () => {
    if (categoryProviders.get(provider.id) === provider) {
      categoryProviders.delete(provider.id);
    }
  };
}

/** Registers (or replaces by `id`) a skill augmentation/modifier provider. Returns an unregister callback. */
export function registerSkillModifierProvider(provider: SkillModifierProvider): () => void {
  modifierProviders.set(provider.id, provider);
  return () => {
    if (modifierProviders.get(provider.id) === provider) {
      modifierProviders.delete(provider.id);
    }
  };
}

/** Returns all registered skill category providers in deterministic `(order, id)` order. */
export function getSkillCategoryProviders(): readonly SkillCategoryProvider[] {
  return [...categoryProviders.values()].sort(compareOrdered);
}

/** Returns all registered skill modifier providers in deterministic `(order, id)` order. */
export function getSkillModifierProviders(): readonly SkillModifierProvider[] {
  return [...modifierProviders.values()].sort(compareOrdered);
}

/** Resolves all skill categories and their items for the provided context. */
export function resolveSkillCategories(ctx: SkillProviderContext): readonly ResolvedSkillCategory[] {
  return getSkillCategoryProviders().map((provider) => ({
    id: provider.id,
    label: provider.label,
    order: provider.order,
    description: provider.description,
    skills: provider.getSkills(ctx),
  }));
}

/** Resolves all skill augmentation/modifier nodes for `skillId` across all registered modifier providers. */
export function resolveSkillModifiers(
  skillId: string,
  ctx: SkillProviderContext,
): readonly SkillAugmentationNode[] {
  const out: SkillAugmentationNode[] = [];
  for (const provider of getSkillModifierProviders()) {
    const nodes = provider.getModifiers(skillId, ctx);
    for (const node of nodes) {
      out.push(node);
    }
  }
  return out;
}

/** Resets both provider registries back to the built-in Chassis & Item-Granted providers. */
export function resetSkillProviderRegistry(): void {
  categoryProviders.clear();
  modifierProviders.clear();
  installBuiltinProviders();
}
