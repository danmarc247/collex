import type { SkillId } from '../core';
import type { EffectId, Item } from './types';

interface ActionGear {
  tier: 3 | 5 | 6;
  base: string;
  name: string;
  action: SkillId;
  effect?: EffectId;
  story: string;
}

/** One design per equipment slot at each tier. Rare pieces keep their base stat passive. */
export const ACTION_GEAR: readonly ActionGear[] = [
  {
    tier: 3,
    base: 'ranging_optic',
    name: 'Enemy Scanner Visor',
    action: 'telemetry_ping',
    story: 'Counts every warm body in the room. Yours appears twice.',
  },
  {
    tier: 3,
    base: 'hivis_vest',
    name: 'Overclock Vest',
    action: 'rig_overclock',
    story: 'Pull both tabs. For a fraction of a second the crowd is the door.',
  },
  {
    tier: 3,
    base: 'work_grips',
    name: 'Arc Gloves',
    action: 'arc_discharge',
    story: 'The safety officer crossed out the word insulated.',
  },
  {
    tier: 3,
    base: 'steel_toe_treads',
    name: 'Hydraulic Boots',
    action: 'hydraulic_surge',
    story: 'The gates close at midnight. These were issued at 23:59.',
  },
  {
    tier: 3,
    base: 'press_credentials',
    name: 'Flare Badge',
    action: 'sodium_flare',
    story: 'Authorizes two flashes in a restricted area. Keep the receipt.',
  },
  {
    tier: 5,
    base: 'safety_goggles',
    name: 'Void Goggles',
    action: 'void_shutter',
    effect: 'cut_to_black',
    story: 'One copy for Records. One for the dark.',
  },
  {
    tier: 5,
    base: 'kevlar_rig',
    name: 'Cryo Vest',
    action: 'cryo_vent',
    effect: 'second_take',
    story: 'The cold keeps a spare body on hand.',
  },
  {
    tier: 5,
    base: 'rigging_gloves',
    name: 'Breach Gloves',
    action: 'pneumatic_breach',
    effect: 'static_debt',
    story: 'First they hear the compressors. Then they read the demands.',
  },
  {
    tier: 5,
    base: 'slurry_waders',
    name: 'Blue Trail Waders',
    action: 'hydraulic_surge',
    effect: 'industrial_cyan',
    story: 'The night crew painted an escape route all the way home.',
  },
  {
    tier: 5,
    base: 'visitor_pass',
    name: 'Decoy Scanner Badge',
    action: 'telemetry_ping',
    effect: 'cardboard_decoy',
    story: 'Admits one employee and one convincing fold of cardboard.',
  },
  {
    tier: 6,
    base: 'plastic_visor',
    name: 'Varga\u2019s Sniper Visor',
    action: 'rail_overwatch',
    effect: 'sodium_overdrive',
    story: 'Every address on the route has the same bullet hole.',
  },
  {
    tier: 6,
    base: 'utility_coat',
    name: 'Marrow\u2019s White Coat',
    action: 'rig_overclock',
    effect: 'monochrome_bleach',
    story: 'No trace of a struggle. Full marks on the inspection.',
  },
  {
    tier: 6,
    base: 'foam_mitts',
    name: 'Kray\u2019s Triple Strike Gloves',
    action: 'arc_discharge',
    effect: 'chromatic_shearing',
    story: 'Knock once and wait for the other two hands.',
  },
  {
    tier: 6,
    base: 'rubber_treads',
    name: '04:04 Sleepwalker Boots',
    action: 'hydraulic_surge',
    effect: 'missed_mark',
    story: 'The footprints stop. The person who followed them does too.',
  },
  {
    tier: 6,
    base: 'unpaid_intern',
    name: 'Brandt\u2019s Payroll Badge',
    action: 'rebar_sweep',
    effect: 'budget_cut',
    story: 'Five names disappear. The next department comes back on paper.',
  },
];

export function applyActionGear(item: Item): void {
  if (item.tier < 3 || item.kind === 'weapon') return;
  const design = ACTION_GEAR.find((d) => d.tier === item.tier && d.base === item.base);
  if (!design) return;
  // A Rare that rolled a different automatic action keeps its ordinary name and that action.
  if (item.tier === 3 && !item.reserveAction && !item.grantedSkills?.includes(design.action)) return;
  item.name = design.name;
  item.flavor = `${design.story} ${item.flavor}`;
  item.grantedSkills = [design.action];
  if (design.effect) item.effects = [design.effect];
}
