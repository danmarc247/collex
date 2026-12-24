/**
 * The relics the Zone bosses own: two each in Sector I, one each in Sectors II to IV. Nothing else drops them.
 * Specs: boss-signature-relics, sector-signature-relics.
 */
import type { RelicDef } from './flavor';

export interface SignatureRelicDef extends RelicDef {
  /** Stable id, kept in saves. */
  readonly id: string;
  /** Zone whose boss owns it. */
  readonly zone: string;
}

export const SIGNATURE_RELICS: readonly SignatureRelicDef[] = [
  {
    id: 'mirror_clause',
    zone: 'corroded_noir',
    name: 'Mirror Clause',
    base: 'rebar_halberd',
    effect: 'mirror_clause',
    flavor: 'Whatever is agreed on one side is binding on the other. Signed twice, once backwards.',
  },
  {
    id: 'blot_treads',
    zone: 'corroded_noir',
    name: 'Blot Treads',
    base: 'steel_toe_treads',
    effect: 'blot_treads',
    flavor: 'The soles never dried. The auditor asked everyone what they saw in the footprints.',
  },
  {
    id: 'feedback_loop',
    zone: 'subdeck_media',
    name: 'Feedback Loop',
    base: 'rigging_gloves',
    effect: 'feedback_loop',
    flavor: 'Hold them near a speaker and they hum. Hold them near a crowd and they do not stop.',
  },
  {
    id: 'dead_channel',
    zone: 'subdeck_media',
    name: 'Dead Channel',
    base: 'ranging_optic',
    effect: 'dead_channel',
    flavor: 'Tuned to a frequency nobody pays for. Stand still long enough and it pays attention.',
  },
  {
    id: 'load_bearing_line',
    zone: 'cyanotype_vault',
    name: 'Load-Bearing Line',
    base: 'longlens_rifle',
    effect: 'load_bearing_line',
    flavor: 'Drawn once with a ruler and never questioned since. Do not lean on it.',
  },
  {
    id: 'blueprint_harness',
    zone: 'cyanotype_vault',
    name: 'Blueprint Harness',
    base: 'kevlar_rig',
    effect: 'blueprint_harness',
    flavor: 'Built exactly to plan. The plan assumed somebody would be shooting at it.',
  },
  {
    id: 'clean_acquittal',
    zone: 'sodium_lightbox',
    name: 'Clean Acquittal',
    base: 'safety_goggles',
    effect: 'clean_acquittal',
    flavor: 'The Arbiter found no evidence that you were ever there. The lenses agree.',
  },
  {
    id: 'opposite_poles',
    zone: 'ferrofluid_forge',
    name: 'Opposite Poles',
    base: 'work_grips',
    effect: 'opposite_poles',
    flavor: 'Left palm north, right palm south. Applauding is not advised.',
  },
  {
    id: 'overflow_valve',
    zone: 'amber_dew',
    name: 'Overflow Valve',
    base: 'press_credentials',
    effect: 'overflow_valve',
    flavor: 'The manifold never lost a drop. It only decided who carried it next.',
  },
  {
    id: 'uv_reserve',
    zone: 'bloom_gallery',
    name: 'Ultraviolet Reserve',
    base: 'taped_shocker',
    effect: 'uv_reserve',
    flavor: 'Charge accrues while nobody is looking. Withdraw it all at once.',
  },
  {
    id: 'three_party_accord',
    zone: 'triptych_monolith',
    name: 'Three-Party Accord',
    base: 'hivis_vest',
    effect: 'three_party_accord',
    flavor: 'Three panels, three signatures, one consequence. The Warden kept the original.',
  },
  {
    id: 'return_angle',
    zone: 'polarized_prism',
    name: 'Return Angle',
    base: 'pneumatic_shotgun',
    effect: 'return_angle',
    flavor: 'The angle in equals the angle out. The complaint form says the same.',
  },
  {
    id: 'blank_allowance',
    zone: 'white_void',
    name: 'Blank Allowance',
    base: 'foam_mitts',
    effect: 'blank_allowance',
    flavor: 'A budget line with nothing written on it. Nothing is what you may keep.',
  },
  {
    id: 'plotted_course',
    zone: 'schematic_vellum',
    name: 'Plotted Course',
    base: 'rubber_treads',
    effect: 'plotted_course',
    flavor: 'The route was drawn before you arrived. Somebody is standing on it.',
  },
  {
    id: 'frost_escrow',
    zone: 'frost_monolith',
    name: 'Frost Escrow',
    base: 'telephoto_rifle',
    effect: 'frost_escrow',
    flavor: 'Assets are held on ice until all parties stop shooting.',
  },
];
