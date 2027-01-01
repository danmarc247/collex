import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import { ORBITAL_GLITCH_VARIANTS } from '../../../src/engine/orbitalGlitchVariants';
import {
  createVfxPreviewController,
  getVfxEntry,
  listVfxByCategory,
  searchVfxEntries,
  VFX_CATEGORIES,
  VFX_CATEGORY_LABELS,
  VFX_REGISTRY,
  type VfxCategory,
} from '../../../src/engine/vfxRegistry';

const EXPECTED_CORE_IDS_BY_CATEGORY: Readonly<
  Record<Exclude<VfxCategory, 'orbital_glitch'>, readonly string[]>
> = {
  ailment_glow: ['ailment_burn_glow', 'ailment_poison_glow', 'ailment_shock_glow', 'ailment_low_hp_glow'],
  combat_fx: [
    'quarks_hit_burst',
    'quarks_crit_burst',
    'hitstop_pulse',
    'camera_trauma_kick',
    'world_text_damage_crit',
    'proving_dummy_flash',
    'boss_death_climax',
    'rare_death_burst',
  ],
  boss_telegraph: ['boss_slam_ring', 'boss_cone_sweep', 'boss_ground_fissure', 'boss_piercing_lance'],
  locomotion_fx: ['dodge_afterimage_burst'],
  hub_vfx: ['hub_tactical_hologram', 'hub_debrief_beacon', 'hub_rig_inspection_pad'],
  environment_fx: ['hub_skylight_rain', 'hub_steam_vents', 'floor_descent_transition', 'zone_tension_climax'],
};

describe('VFX Debug Registry', () => {
  test('remains pure TypeScript with zero three or DOM references', () => {
    const src =
      readFileSync(resolve(process.cwd(), 'src/engine/vfxRegistry.ts'), 'utf8') +
      '\n' +
      readFileSync(resolve(process.cwd(), 'src/engine/vfxCatalog.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(/\b(window|document|HTMLElement)\b/);
  });

  test('exposes all 7 VFX categories and valid metadata on every entry without duplicate IDs', () => {
    expect(VFX_CATEGORIES).toEqual([
      'orbital_glitch',
      'ailment_glow',
      'combat_fx',
      'boss_telegraph',
      'locomotion_fx',
      'hub_vfx',
      'environment_fx',
    ]);

    const seenIds = new Set<string>();
    const validCategories = new Set<string>(VFX_CATEGORIES);

    for (const category of VFX_CATEGORIES) {
      expect(VFX_CATEGORY_LABELS[category]).toBeTruthy();
      expect(listVfxByCategory(category).length).toBeGreaterThan(0);
    }

    for (const entry of VFX_REGISTRY) {
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);

      expect(entry.id.trim().length).toBeGreaterThan(0);
      expect(entry.label.trim().length).toBeGreaterThan(0);
      expect(validCategories.has(entry.category)).toBe(true);
      expect(entry.mode === 'trigger' || entry.mode === 'toggle').toBe(true);
      expect(entry.description.trim().length).toBeGreaterThan(0);
      expect(typeof entry.reducedMotionSafe).toBe('boolean');
      expect(Array.isArray(entry.tags)).toBe(true);
      expect(entry.tags.length).toBeGreaterThan(0);
    }
  });

  test('completeness guard: registers all 14 ORBITAL_GLITCH_VARIANTS with direction and glitch profile', () => {
    expect(ORBITAL_GLITCH_VARIANTS).toHaveLength(14);

    const orbitalEntries = listVfxByCategory('orbital_glitch');
    expect(orbitalEntries).toHaveLength(ORBITAL_GLITCH_VARIANTS.length);

    for (const variant of ORBITAL_GLITCH_VARIANTS) {
      const entry = getVfxEntry(variant.id);
      expect(entry).toBeDefined();
      expect(entry?.category).toBe('orbital_glitch');
      expect(entry?.mode).toBe('trigger');

      const expectedDir = variant.direction === 1 ? 'CW' : 'CCW';
      expect(entry?.label).toContain(`(${expectedDir})`);
      expect(entry?.description).toContain(expectedDir);
      expect(entry?.description).toContain(variant.glitchProfile);
      expect(entry?.tags).toContain(expectedDir.toLowerCase());
      expect(entry?.tags).toContain(variant.glitchProfile);
    }
  });

  test('completeness guard: registers all core subsystem VFX IDs in their expected categories and modes', () => {
    for (const [category, expectedIds] of Object.entries(EXPECTED_CORE_IDS_BY_CATEGORY) as Array<
      [Exclude<VfxCategory, 'orbital_glitch'>, readonly string[]]
    >) {
      const entries = listVfxByCategory(category);
      const actualIds = new Set(entries.map((entry) => entry.id));

      for (const expectedId of expectedIds) {
        expect(actualIds.has(expectedId)).toBe(true);
        const entry = getVfxEntry(expectedId);
        expect(entry?.category).toBe(category);
      }
    }

    for (const ailmentId of EXPECTED_CORE_IDS_BY_CATEGORY.ailment_glow) {
      expect(getVfxEntry(ailmentId)?.mode).toBe('toggle');
    }

    for (const combatId of EXPECTED_CORE_IDS_BY_CATEGORY.combat_fx) {
      expect(getVfxEntry(combatId)?.mode).toBe('trigger');
    }
  });

  test('getVfxEntry, listVfxByCategory, and searchVfxEntries query accurately', () => {
    expect(getVfxEntry('non_existent_vfx_id')).toBeUndefined();

    const burn = getVfxEntry('ailment_burn_glow');
    expect(burn?.category).toBe('ailment_glow');
    expect(burn?.label).toContain('Burn');

    const descent = getVfxEntry('floor_descent_transition');
    expect(descent).toBeDefined();
    expect(descent?.category).toBe('environment_fx');
    expect(descent?.mode).toBe('trigger');

    const climax = getVfxEntry('zone_tension_climax');
    expect(climax).toBeDefined();
    expect(climax?.category).toBe('environment_fx');
    expect(climax?.mode).toBe('trigger');
    expect(climax?.reducedMotionSafe).toBe(true);
    expect(climax?.tags).toEqual(['environment', 'tension', 'boss', 'climax', 'power_dip', 'vignette']);

    expect(searchVfxEntries('')).toEqual(VFX_REGISTRY);
    expect(searchVfxEntries('   ', 'ailment_glow')).toEqual(listVfxByCategory('ailment_glow'));

    const cwDistortion = searchVfxEntries('CW distortion', 'orbital_glitch');
    expect(cwDistortion.map((e) => e.id)).toContain('spiral_iris_cw');
    expect(cwDistortion.some((e) => e.id === 'aperture_blades_ccw')).toBe(false);

    const quarksHits = searchVfxEntries('QUARKS', 'combat_fx');
    expect(quarksHits.map((e) => e.id)).toEqual(['quarks_hit_burst', 'quarks_crit_burst']);

    expect(searchVfxEntries('quarks', 'ailment_glow')).toEqual([]);
    expect(searchVfxEntries('definitely_no_match_xyz')).toEqual([]);
  });

  test('createVfxPreviewController manages toggle state, trigger listeners, validation, and disposal', () => {
    const controller = createVfxPreviewController();
    const triggerListener = vi.fn();
    const toggleListener = vi.fn();

    const unsubTrigger = controller.onTrigger(triggerListener);
    const unsubToggle = controller.onToggle(toggleListener);

    // Toggle lifecycle
    expect(controller.isActive('ailment_burn_glow')).toBe(false);
    expect(controller.getActiveIds()).toEqual([]);

    expect(controller.toggle('ailment_burn_glow')).toBe(true);
    expect(controller.isActive('ailment_burn_glow')).toBe(true);
    expect(controller.getActiveIds()).toEqual(['ailment_burn_glow']);
    expect(toggleListener).toHaveBeenCalledTimes(1);
    expect(toggleListener).toHaveBeenLastCalledWith({
      id: 'ailment_burn_glow',
      entry: getVfxEntry('ailment_burn_glow'),
      active: true,
    });

    // Redundant setToggle does not fire duplicate listener events
    expect(controller.setToggle('ailment_burn_glow', true)).toBe(true);
    expect(toggleListener).toHaveBeenCalledTimes(1);

    expect(controller.setToggle('boss_slam_ring', true)).toBe(true);
    expect(controller.getActiveIds()).toEqual(['ailment_burn_glow', 'boss_slam_ring']);
    expect(toggleListener).toHaveBeenCalledTimes(2);

    controller.clearToggles();
    expect(controller.getActiveIds()).toEqual([]);
    expect(toggleListener).toHaveBeenCalledTimes(4);

    // Trigger lifecycle
    const first = controller.trigger('spiral_iris_cw');
    const second = controller.trigger('quarks_crit_burst');
    expect(first.sequence).toBe(1);
    expect(second.sequence).toBe(2);
    expect(controller.getTriggerCount()).toBe(2);
    expect(controller.getTriggerCount('spiral_iris_cw')).toBe(1);
    expect(controller.getTriggerCount('quarks_crit_burst')).toBe(1);
    expect(controller.getTriggerCount('quarks_hit_burst')).toBe(0);
    expect(triggerListener).toHaveBeenCalledTimes(2);

    // Unsubscribe stops further notifications
    unsubTrigger();
    controller.trigger('quarks_hit_burst');
    expect(triggerListener).toHaveBeenCalledTimes(2);
    expect(controller.getTriggerCount()).toBe(3);

    // Mode and ID validation
    expect(() => controller.trigger('unknown_fx')).toThrow(/Unknown VFX registry id/);
    expect(() => controller.toggle('unknown_fx')).toThrow(/Unknown VFX registry id/);
    expect(() => controller.trigger('ailment_burn_glow')).toThrow(/cannot be triggered/);
    expect(() => controller.toggle('quarks_hit_burst')).toThrow(/cannot be toggled/);
    expect(() => controller.setToggle('quarks_hit_burst', true)).toThrow(/cannot be toggled/);

    // Dispose turns off active toggles before detaching listeners
    controller.setToggle('hub_skylight_rain', true);
    expect(toggleListener).toHaveBeenCalledTimes(5);
    controller.dispose();
    expect(controller.getActiveIds()).toEqual([]);
    expect(controller.getTriggerCount()).toBe(0);
    expect(toggleListener).toHaveBeenCalledTimes(6);

    unsubToggle();
    controller.setToggle('hub_steam_vents', true);
    expect(toggleListener).toHaveBeenCalledTimes(6);
  });
});
