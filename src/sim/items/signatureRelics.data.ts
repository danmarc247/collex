/** The two relics each zone boss owns. Nothing else drops them. Spec: boss-signature-relics. */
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
];
