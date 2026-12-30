/**
 * The relics the Zone bosses own: two each in Sector I, one each in Sectors II to V. Nothing else drops them.
 * Specs: boss-signature-relics, sector-signature-relics, signature-tradeoffs.
 */
import type { RelicDef } from './flavor';

export interface SignatureRelicDef extends RelicDef {
  /** Stable id, kept in saves. */
  readonly id: string;
  /** Zone whose boss owns it. */
  readonly zone: string;
  /** Most affixes it keeps, for a rule that has no other price. */
  readonly affixes?: number;
}

export const SIGNATURE_RELICS: readonly SignatureRelicDef[] = [
  {
    id: 'mirror_clause',
    zone: 'corroded_noir',
    name: 'Mirror Strike Hammer',
    base: 'rebar_halberd',
    effect: 'mirror_clause',
    flavor: 'Whatever is agreed on one side is binding on the other. Signed twice, once backwards.',
  },
  {
    id: 'blot_treads',
    zone: 'corroded_noir',
    name: 'Paint Shock Boots',
    base: 'steel_toe_treads',
    effect: 'blot_treads',
    flavor: 'The soles never dried. The auditor asked everyone what they saw in the footprints.',
  },
  {
    id: 'feedback_loop',
    zone: 'subdeck_media',
    name: 'Quick Recharge Gloves',
    base: 'rigging_gloves',
    effect: 'feedback_loop',
    flavor: 'Hold them near a speaker and they hum. Hold them near a crowd and they do not stop.',
  },
  {
    id: 'dead_channel',
    zone: 'subdeck_media',
    name: 'Returning Shot Visor',
    base: 'ranging_optic',
    effect: 'dead_channel',
    flavor: 'Tuned to a frequency nobody pays for. Everything you send comes back unopened.',
  },
  {
    id: 'load_bearing_line',
    zone: 'cyanotype_vault',
    name: 'Tripwire Rifle',
    base: 'longlens_rifle',
    effect: 'load_bearing_line',
    flavor: 'Drawn once with a ruler and never questioned since. Do not lean on it.',
  },
  {
    id: 'blueprint_harness',
    zone: 'cyanotype_vault',
    name: 'Emergency Shield Vest',
    base: 'kevlar_rig',
    effect: 'blueprint_harness',
    flavor: 'Built exactly to plan. The plan assumed somebody would be shooting at it.',
  },
  {
    id: 'clean_acquittal',
    zone: 'sodium_lightbox',
    name: 'Double Dodge Goggles',
    base: 'safety_goggles',
    effect: 'clean_acquittal',
    flavor: 'The Arbiter found no evidence that you were ever there. The lenses agree.',
  },
  {
    id: 'opposite_poles',
    zone: 'ferrofluid_forge',
    name: 'Magnet Gloves',
    base: 'work_grips',
    effect: 'opposite_poles',
    flavor: 'Left palm north, right palm south. Applauding is not advised.',
  },
  {
    id: 'overflow_valve',
    zone: 'amber_dew',
    name: 'Contagion Badge',
    base: 'press_credentials',
    effect: 'overflow_valve',
    flavor: 'The manifold never lost a drop. It only decided who carried it next.',
  },
  {
    id: 'uv_reserve',
    zone: 'bloom_gallery',
    name: 'Charged Strike Baton',
    base: 'taped_shocker',
    effect: 'uv_reserve',
    flavor: 'Charge accrues while nobody is looking. Withdraw it all at once.',
  },
  {
    id: 'three_party_accord',
    zone: 'triptych_monolith',
    name: 'Triple Target Vest',
    base: 'hivis_vest',
    effect: 'three_party_accord',
    flavor: 'Three panels, three signatures, one consequence. The Warden kept the original.',
  },
  {
    id: 'return_angle',
    zone: 'polarized_prism',
    name: 'Ricochet Shotgun',
    base: 'pneumatic_shotgun',
    effect: 'return_angle',
    flavor: 'The angle in equals the angle out. The complaint form says the same.',
  },
  {
    id: 'blank_allowance',
    zone: 'white_void',
    name: 'Stim Blast Gloves',
    base: 'foam_mitts',
    effect: 'blank_allowance',
    flavor: 'A budget line with nothing written on it. Nothing is what you may keep.',
  },
  {
    id: 'plotted_course',
    zone: 'schematic_vellum',
    name: 'Running Charge Boots',
    base: 'rubber_treads',
    effect: 'plotted_course',
    flavor: 'The route was drawn before you arrived. Somebody is standing on it.',
  },
  {
    id: 'frost_escrow',
    zone: 'frost_monolith',
    name: 'Ice Pillar Rifle',
    base: 'telephoto_rifle',
    effect: 'frost_escrow',
    flavor: 'Assets are held on ice until all parties stop shooting.',
  },
  {
    id: 'borrowed_skin',
    zone: 'splintered_web',
    name: 'Contagious Decoy Coat',
    base: 'utility_coat',
    effect: 'borrowed_skin',
    affixes: 4,
    flavor: 'Made to your measurements by something that had only seen you ill.',
  },
  {
    id: 'negative_space',
    zone: 'astrolabe_abyss',
    name: 'Undertow Hammer',
    base: 'conduit_halberd',
    effect: 'negative_space',
    flavor: 'The report lists what is missing. The missing part is closer than before.',
  },
  {
    id: 'fault_memory',
    zone: 'synaptic_cortex',
    name: 'Second Blast Badge',
    base: 'visitor_pass',
    effect: 'fault_memory',
    affixes: 4,
    flavor: 'Logs every failure once. Replays it to make sure it was understood.',
  },
];
