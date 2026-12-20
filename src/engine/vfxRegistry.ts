/**
 * Authoritative VFX Debug Registry & Preview Controller.
 *
 * Pure TypeScript catalog (zero `three`, zero DOM) of every inspectable visual effect across
 * 7 subsystems: dynamic orbital glitch transitions (imported directly from
 * `ORBITAL_GLITCH_VARIANTS`), player ailment glows, combat bursts/feedback, boss telegraphs,
 * locomotion FX, hub micro-FX, and environment FX.
 */

import {
  ORBITAL_GLITCH_VARIANTS,
  type OrbitalGlitchProfile,
  type OrbitalGlitchVariant,
} from './orbitalGlitchVariants';

export const VFX_CATEGORIES = [
  'orbital_glitch',
  'ailment_glow',
  'combat_fx',
  'boss_telegraph',
  'locomotion_fx',
  'hub_vfx',
  'environment_fx',
] as const;

export type VfxCategory = (typeof VFX_CATEGORIES)[number];

export type VfxMode = 'trigger' | 'toggle';

export interface VfxEntry {
  readonly id: string;
  readonly label: string;
  readonly category: VfxCategory;
  readonly mode: VfxMode;
  readonly description: string;
  readonly reducedMotionSafe: boolean;
  readonly tags: readonly string[];
}

export const VFX_CATEGORY_LABELS: Readonly<Record<VfxCategory, string>> = Object.freeze({
  orbital_glitch: 'ORBITAL GLITCH',
  ailment_glow: 'AILMENT GLOW',
  combat_fx: 'COMBAT FX',
  boss_telegraph: 'BOSS TELEGRAPH',
  locomotion_fx: 'LOCOMOTION FX',
  hub_vfx: 'HUB VFX',
  environment_fx: 'ENVIRONMENT FX',
});

const PROFILE_LABELS: Readonly<Record<OrbitalGlitchProfile, string>> = {
  distortion: 'Distortion Warp',
  jitter: 'High-Frequency Jitter',
  noise: 'Curl Noise Static',
  slice_shear: 'Horizontal Slice Shear',
  chromatic_split: 'Chromatic RGB Split',
  block_quantize: 'Block Quantization',
  phosphor_persistence: 'Phosphor Persistence',
  signal_dropout: 'Signal Dropout Gate',
};

const UPPERCASE_WORDS = new Set(['crt', 'cw', 'ccw', 'hp', 'rgb', 'fx', 'vfx']);

function formatVariantLabel(variant: OrbitalGlitchVariant): string {
  const dirLabel = variant.direction === 1 ? 'CW' : 'CCW';
  const baseId = variant.id.replace(/_(cw|ccw)$/i, '');
  const words = baseId.split('_').map((part) => {
    const lower = part.toLowerCase();
    if (UPPERCASE_WORDS.has(lower)) return lower.toUpperCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
  return `${words.join(' ')} (${dirLabel})`;
}

function buildOrbitalGlitchEntry(variant: OrbitalGlitchVariant): VfxEntry {
  const dirCode = variant.direction === 1 ? 'CW' : 'CCW';
  const dirWord = variant.direction === 1 ? 'clockwise' : 'counter-clockwise';
  const profileLabel = PROFILE_LABELS[variant.glitchProfile];

  return Object.freeze({
    id: variant.id,
    label: formatVariantLabel(variant),
    category: 'orbital_glitch',
    mode: 'trigger',
    description: `${dirCode} (${dirWord}) orbital glitch transition using ${profileLabel} (${variant.glitchProfile}) profile, ${variant.baseTurns} turns, accent ${variant.accentHex}.`,
    reducedMotionSafe: false,
    tags: Object.freeze([
      'orbital',
      'transition',
      'glitch',
      dirCode.toLowerCase(),
      dirWord,
      variant.glitchProfile,
      profileLabel.toLowerCase(),
      variant.accentHex.toLowerCase(),
    ]),
  });
}

const ORBITAL_GLITCH_ENTRIES: readonly VfxEntry[] = ORBITAL_GLITCH_VARIANTS.map(buildOrbitalGlitchEntry);

const CORE_VFX_ENTRIES: readonly VfxEntry[] = [
  // Ailment Glow
  Object.freeze({
    id: 'ailment_burn_glow',
    label: 'Burn Ailment Glow',
    category: 'ailment_glow',
    mode: 'toggle',
    description:
      'K-04 player point light and TSL emissive burn aura (#FF6A1F to #FF8A2A); clamps to steady glow under reduced motion.',
    reducedMotionSafe: true,
    tags: Object.freeze(['ailment', 'burn', 'fire', 'emissive', 'player', 'glow']),
  }),
  Object.freeze({
    id: 'ailment_poison_glow',
    label: 'Poison Ailment Glow',
    category: 'ailment_glow',
    mode: 'toggle',
    description:
      'K-04 corrosive emerald-green poison aura (#36D96A to #24B868) with slow toxic pulse; steady when reduced motion is active.',
    reducedMotionSafe: true,
    tags: Object.freeze(['ailment', 'poison', 'toxic', 'emissive', 'player', 'glow']),
  }),
  Object.freeze({
    id: 'ailment_shock_glow',
    label: 'Shock Ailment Glow',
    category: 'ailment_glow',
    mode: 'toggle',
    description:
      'K-04 ultraviolet/cyan electric shock aura (#7A3CFF to #18E0D0); suppresses arc flicker to steady glow under reduced motion.',
    reducedMotionSafe: true,
    tags: Object.freeze(['ailment', 'shock', 'electric', 'arc', 'player', 'glow']),
  }),
  Object.freeze({
    id: 'ailment_low_hp_glow',
    label: 'Low HP Warning Glow',
    category: 'ailment_glow',
    mode: 'toggle',
    description:
      'K-04 critical integrity warning tint (#D63A2F) below 35% HP; renders steady crimson accent in reduced motion mode.',
    reducedMotionSafe: true,
    tags: Object.freeze(['ailment', 'low_hp', 'warning', 'crimson', 'player', 'glow']),
  }),

  // Combat FX
  Object.freeze({
    id: 'quarks_hit_burst',
    label: 'Quarks Hit Burst',
    category: 'combat_fx',
    mode: 'trigger',
    description: 'Pooled three.quarks directional spark burst emitted at melee or projectile impact point.',
    reducedMotionSafe: true,
    tags: Object.freeze(['combat', 'quarks', 'particles', 'hit', 'sparks', 'impact']),
  }),
  Object.freeze({
    id: 'quarks_crit_burst',
    label: 'Quarks Critical Burst',
    category: 'combat_fx',
    mode: 'trigger',
    description: 'High-energy pooled three.quarks critical hit radial flare and secondary shrapnel burst.',
    reducedMotionSafe: false,
    tags: Object.freeze(['combat', 'quarks', 'particles', 'crit', 'critical', 'burst']),
  }),
  Object.freeze({
    id: 'hitstop_pulse',
    label: 'Hitstop Frame Pulse',
    category: 'combat_fx',
    mode: 'trigger',
    description: 'Short deterministic hit-freeze impact pulse emphasizing heavy weapon contact.',
    reducedMotionSafe: false,
    tags: Object.freeze(['combat', 'hitstop', 'freeze', 'feel', 'impact']),
  }),
  Object.freeze({
    id: 'camera_trauma_kick',
    label: 'Camera Trauma Kick',
    category: 'combat_fx',
    mode: 'trigger',
    description: 'Decaying rotational and translational camera trauma shake impulse for heavy hits.',
    reducedMotionSafe: false,
    tags: Object.freeze(['combat', 'camera', 'trauma', 'shake', 'feel']),
  }),
  Object.freeze({
    id: 'world_text_damage_crit',
    label: 'World Text Crit Pop',
    category: 'combat_fx',
    mode: 'trigger',
    description: 'Floating world-space critical damage telemetry readout anchored above the target.',
    reducedMotionSafe: true,
    tags: Object.freeze(['combat', 'world_text', 'damage', 'crit', 'numbers', 'telemetry']),
  }),
  Object.freeze({
    id: 'proving_dummy_flash',
    label: 'Proving Dummy Hit Flash',
    category: 'combat_fx',
    mode: 'trigger',
    description: 'Proving Bay target emissive impact flash and kinetic recoil feedback.',
    reducedMotionSafe: true,
    tags: Object.freeze(['combat', 'proving_bay', 'dummy', 'flash', 'hit']),
  }),
  Object.freeze({
    id: 'boss_death_climax',
    label: 'Boss Death Climax',
    category: 'combat_fx',
    mode: 'trigger',
    description:
      '4-beat boss death choreography: hydraulic lock, emissive overload, shockwave collapse with loot ejection, and Bayer dither dissolve.',
    reducedMotionSafe: true,
    tags: Object.freeze(['combat', 'boss', 'death', 'climax', 'choreography', 'dither', 'dissolve']),
  }),
  Object.freeze({
    id: 'rare_death_burst',
    label: 'Rare Death Burst',
    category: 'combat_fx',
    mode: 'trigger',
    description:
      'Snappy rare enemy death burst across scanline shear, filigree ink unravel, capacitor shortout, and thermal slag meltdown variants.',
    reducedMotionSafe: true,
    tags: Object.freeze(['combat', 'rare', 'elite', 'death', 'burst', 'choreography', 'dissolve']),
  }),

  // Boss Telegraph
  Object.freeze({
    id: 'boss_slam_ring',
    label: 'Boss Slam Ring',
    category: 'boss_telegraph',
    mode: 'toggle',
    description: 'Expanding radial Line2NodeMaterial ground ring telegraphing an incoming boss slam AoE.',
    reducedMotionSafe: true,
    tags: Object.freeze(['boss', 'telegraph', 'slam', 'ring', 'aoe', 'halo']),
  }),
  Object.freeze({
    id: 'boss_cone_sweep',
    label: 'Boss Cone Sweep',
    category: 'boss_telegraph',
    mode: 'toggle',
    description: 'Animated sector arc ribbons marking a wide boss cleave/cone sweep danger zone.',
    reducedMotionSafe: true,
    tags: Object.freeze(['boss', 'telegraph', 'cone', 'cleave', 'sweep', 'arc']),
  }),
  Object.freeze({
    id: 'boss_molten_hazard',
    label: 'Boss Molten Hazard',
    category: 'boss_telegraph',
    mode: 'toggle',
    description: 'Persistent foundry/boss molten floor hazard perimeter with thermal boundary markers.',
    reducedMotionSafe: true,
    tags: Object.freeze(['boss', 'telegraph', 'molten', 'hazard', 'zone', 'fire']),
  }),
  Object.freeze({
    id: 'boss_summon_beacon',
    label: 'Boss Summon Beacon',
    category: 'boss_telegraph',
    mode: 'trigger',
    description: 'Vertical reinforcement beacon pulse signaling incoming boss encounter add spawns.',
    reducedMotionSafe: true,
    tags: Object.freeze(['boss', 'telegraph', 'summon', 'beacon', 'spawn']),
  }),

  // Locomotion FX
  Object.freeze({
    id: 'dodge_afterimage_burst',
    label: 'Dodge Afterimage Burst',
    category: 'locomotion_fx',
    mode: 'trigger',
    description: 'Deterministic translucent TSL silhouette trail spawned during K-04 dodge roll.',
    reducedMotionSafe: false,
    tags: Object.freeze(['locomotion', 'dodge', 'roll', 'afterimage', 'trail', 'ghost']),
  }),
  Object.freeze({
    id: 'sprint_gate_laser',
    label: 'Sprint Gate Laser',
    category: 'locomotion_fx',
    mode: 'toggle',
    description: 'Outpost-04 movement course laser timing gate beam and trip-state indicator.',
    reducedMotionSafe: true,
    tags: Object.freeze(['locomotion', 'sprint', 'gate', 'laser', 'course']),
  }),

  // Hub VFX
  Object.freeze({
    id: 'hub_tactical_hologram',
    label: 'Hub Tactical Hologram',
    category: 'hub_vfx',
    mode: 'toggle',
    description:
      'Central rotunda Sector 01 tactical hologram diorama with wing status nodes and threat core.',
    reducedMotionSafe: true,
    tags: Object.freeze(['hub', 'rotunda', 'hologram', 'diorama', 'sector_01']),
  }),
  Object.freeze({
    id: 'hub_calibration_spark',
    label: 'Calibration Bench Spark',
    category: 'hub_vfx',
    mode: 'trigger',
    description: 'Gaffer calibration bench electric weld spark shower and diagnostic flash.',
    reducedMotionSafe: true,
    tags: Object.freeze(['hub', 'calibration', 'bench', 'spark', 'gaffer']),
  }),
  Object.freeze({
    id: 'hub_debrief_beacon',
    label: 'Hub Debrief Beacon',
    category: 'hub_vfx',
    mode: 'toggle',
    description: 'Supervisor wing holographic debrief terminal beacon and uplink column.',
    reducedMotionSafe: true,
    tags: Object.freeze(['hub', 'debrief', 'beacon', 'supervisor', 'ultraviolet']),
  }),
  Object.freeze({
    id: 'hub_rig_inspection_pad',
    label: 'Rig Inspection Pad',
    category: 'hub_vfx',
    mode: 'toggle',
    description: 'Proving Bay rig inspection floor projection grid and alignment ring.',
    reducedMotionSafe: true,
    tags: Object.freeze(['hub', 'rig', 'inspection', 'pad', 'proving_bay']),
  }),

  // Environment FX
  Object.freeze({
    id: 'hub_skylight_rain',
    label: 'Hub Skylight Rain',
    category: 'environment_fx',
    mode: 'toggle',
    description: 'Outpost-04 skylight rain streaks, shaft mist, and wet grate puddle ripples.',
    reducedMotionSafe: true,
    tags: Object.freeze(['environment', 'hub', 'rain', 'skylight', 'wetness', 'ripples']),
  }),
  Object.freeze({
    id: 'hub_steam_vents',
    label: 'Hub Steam Vents',
    category: 'environment_fx',
    mode: 'toggle',
    description: 'Pressurized industrial steam plumes rising from flooded Outpost-04 floor grates.',
    reducedMotionSafe: true,
    tags: Object.freeze(['environment', 'hub', 'steam', 'vents', 'fog', 'atmosphere']),
  }),
  Object.freeze({
    id: 'fluorescent_flicker_surge',
    label: 'Fluorescent Flicker Surge',
    category: 'environment_fx',
    mode: 'trigger',
    description: 'Overhead industrial lightbox ballast surge triggering synchronized strobe/dying flicker.',
    reducedMotionSafe: false,
    tags: Object.freeze(['environment', 'lighting', 'fluorescent', 'flicker', 'strobe', 'ballast']),
  }),
  Object.freeze({
    id: 'floor_descent_transition',
    label: 'Floor Descent Gate Transition',
    category: 'environment_fx',
    mode: 'trigger',
    description:
      'One-way multi-floor sector descent transition alternating CW/CCW logarithmic orbital glitch sweep.',
    reducedMotionSafe: true,
    tags: Object.freeze(['orbital', 'glitch', 'transition', 'floor', 'descent', 'no_backtrack']),
  }),
  Object.freeze({
    id: 'zone_tension_climax',
    label: 'Zone Tension Climax',
    category: 'environment_fx',
    mode: 'trigger',
    description: 'Boss Climax power-dip and vignette tension pulse across active sector lighting.',
    reducedMotionSafe: true,
    tags: Object.freeze(['environment', 'tension', 'boss', 'climax', 'power_dip', 'vignette']),
  }),
];

export const VFX_REGISTRY: readonly VfxEntry[] = Object.freeze([
  ...ORBITAL_GLITCH_ENTRIES,
  ...CORE_VFX_ENTRIES,
]);

const ENTRY_BY_ID = new Map<string, VfxEntry>();
const ENTRIES_BY_CATEGORY = new Map<VfxCategory, VfxEntry[]>();
const SEARCH_WORDS_BY_ID = new Map<string, readonly string[]>();

function buildSearchWords(entry: VfxEntry): readonly string[] {
  const raw =
    `${entry.id} ${entry.label} ${entry.category} ${entry.description} ${entry.tags.join(' ')}`.toLowerCase();
  const words = new Set<string>();
  for (const chunk of raw.split(/\s+/)) {
    if (!chunk) continue;
    words.add(chunk);
    for (const part of chunk.split(/[^a-z0-9#_]+/)) {
      if (part) words.add(part);
    }
    for (const sub of chunk.split(/[^a-z0-9#]+/)) {
      if (sub) words.add(sub);
    }
  }
  return Array.from(words);
}

for (const cat of VFX_CATEGORIES) {
  ENTRIES_BY_CATEGORY.set(cat, []);
}

for (const entry of VFX_REGISTRY) {
  if (ENTRY_BY_ID.has(entry.id)) {
    throw new Error(`Duplicate VFX registry id: ${entry.id}`);
  }
  ENTRY_BY_ID.set(entry.id, entry);
  ENTRIES_BY_CATEGORY.get(entry.category)?.push(entry);
  SEARCH_WORDS_BY_ID.set(entry.id, buildSearchWords(entry));
}

for (const [cat, entries] of ENTRIES_BY_CATEGORY) {
  ENTRIES_BY_CATEGORY.set(cat, Object.freeze(entries) as VfxEntry[]);
}

export function getVfxEntry(id: string): VfxEntry | undefined {
  return ENTRY_BY_ID.get(id);
}

export function listVfxByCategory(category: VfxCategory): readonly VfxEntry[] {
  return ENTRIES_BY_CATEGORY.get(category) ?? [];
}

export function searchVfxEntries(query: string, category?: VfxCategory): readonly VfxEntry[] {
  const pool = category ? listVfxByCategory(category) : VFX_REGISTRY;
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return pool;

  const tokens = trimmed.split(/\s+/);
  return pool.filter((entry) => {
    const words = SEARCH_WORDS_BY_ID.get(entry.id) ?? [];
    for (const token of tokens) {
      if (!words.some((w) => w.startsWith(token))) return false;
    }
    return true;
  });
}

export interface VfxTriggerEvent {
  readonly id: string;
  readonly entry: VfxEntry;
  readonly sequence: number;
}

export interface VfxToggleEvent {
  readonly id: string;
  readonly entry: VfxEntry;
  readonly active: boolean;
}

export type VfxTriggerListener = (event: VfxTriggerEvent) => void;
export type VfxToggleListener = (event: VfxToggleEvent) => void;

export interface VfxPreviewController {
  isActive(id: string): boolean;
  getActiveIds(): readonly string[];
  getTriggerCount(id?: string): number;
  trigger(id: string): VfxTriggerEvent;
  toggle(id: string): boolean;
  setToggle(id: string, active: boolean): boolean;
  clearToggles(): void;
  onTrigger(listener: VfxTriggerListener): () => void;
  onToggle(listener: VfxToggleListener): () => void;
  dispose(): void;
}

function requireEntry(id: string): VfxEntry {
  const entry = ENTRY_BY_ID.get(id);
  if (!entry) {
    throw new Error(`Unknown VFX registry id: ${id}`);
  }
  return entry;
}

export function createVfxPreviewController(): VfxPreviewController {
  const activeToggles = new Set<string>();
  const triggerCounts = new Map<string, number>();
  const triggerListeners = new Set<VfxTriggerListener>();
  const toggleListeners = new Set<VfxToggleListener>();
  let totalTriggers = 0;

  function emitToggle(entry: VfxEntry, active: boolean): void {
    const event: VfxToggleEvent = { id: entry.id, entry, active };
    for (const listener of [...toggleListeners]) {
      listener(event);
    }
  }

  return {
    isActive(id: string): boolean {
      return activeToggles.has(id);
    },

    getActiveIds(): readonly string[] {
      return Array.from(activeToggles);
    },

    getTriggerCount(id?: string): number {
      if (id === undefined) return totalTriggers;
      return triggerCounts.get(id) ?? 0;
    },

    trigger(id: string): VfxTriggerEvent {
      const entry = requireEntry(id);
      if (entry.mode !== 'trigger') {
        throw new Error(`VFX entry "${id}" has mode "${entry.mode}" and cannot be triggered.`);
      }
      totalTriggers += 1;
      triggerCounts.set(id, (triggerCounts.get(id) ?? 0) + 1);
      const event: VfxTriggerEvent = {
        id: entry.id,
        entry,
        sequence: totalTriggers,
      };
      for (const listener of [...triggerListeners]) {
        listener(event);
      }
      return event;
    },

    setToggle(id: string, active: boolean): boolean {
      const entry = requireEntry(id);
      if (entry.mode !== 'toggle') {
        throw new Error(`VFX entry "${id}" has mode "${entry.mode}" and cannot be toggled.`);
      }
      const currentlyActive = activeToggles.has(id);
      if (currentlyActive === active) return active;

      if (active) activeToggles.add(id);
      else activeToggles.delete(id);

      emitToggle(entry, active);
      return active;
    },

    toggle(id: string): boolean {
      const entry = requireEntry(id);
      if (entry.mode !== 'toggle') {
        throw new Error(`VFX entry "${id}" has mode "${entry.mode}" and cannot be toggled.`);
      }
      const next = !activeToggles.has(id);
      if (next) activeToggles.add(id);
      else activeToggles.delete(id);

      emitToggle(entry, next);
      return next;
    },

    clearToggles(): void {
      if (activeToggles.size === 0) return;
      const ids = Array.from(activeToggles);
      activeToggles.clear();
      for (const id of ids) {
        const entry = ENTRY_BY_ID.get(id);
        if (entry) emitToggle(entry, false);
      }
    },

    onTrigger(listener: VfxTriggerListener): () => void {
      triggerListeners.add(listener);
      return () => {
        triggerListeners.delete(listener);
      };
    },

    onToggle(listener: VfxToggleListener): () => void {
      toggleListeners.add(listener);
      return () => {
        toggleListeners.delete(listener);
      };
    },

    dispose(): void {
      this.clearToggles();
      triggerListeners.clear();
      toggleListeners.clear();
      triggerCounts.clear();
      totalTriggers = 0;
    },
  };
}
