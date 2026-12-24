import { debugViewAvailable } from './debugAccess';

const outpost = { scene: 'hub', level: 1, weapon: 'halberd', seed: 7 } as const;

const floor = { ...outpost, issue: '#21', level: 24, weapon: 'rifle' } as const;

/** Only ready checks awaiting a decision belong here. IDs double as stable review links. */
export const reviews = [
  {
    ...outpost,
    id: 'dialogue-room',
    issue: 'Dialogue room',
    scene: 'reference',
    check: 'Approach any speaker in Corroded Noir. Select a hub and story state to test dialogue.',
  },
  {
    ...outpost,
    id: 'burst',
    issue: 'Collex-6qcg',
    scene: 'tenement',
    check: 'Sweep a group with the halberd. Check for one number per hit and readable timing.',
  },
  {
    ...outpost,
    id: 'hero-lean',
    issue: 'Collex-4d00',
    check:
      'Run in circles, reverse and stop. Judge the slight lean into turns, forward when starting and back when stopping. With Reduced motion on, the hero stays upright.',
  },
  {
    ...outpost,
    id: 'species-size',
    issue: 'Collex-6jn.6',
    scene: 'tenement',
    level: 12,
    check:
      'Fight the packs of the floor. Judge size and speed: small quick swarms, slow heavy enemies, large elites. Check that hits and floor marks fit the bodies.',
  },
  {
    ...outpost,
    id: 'coat',
    issue: 'Collex-72m',
    weapon: 'rifle',
    check: 'Run, dodge with Space and stop to check the bend and settling of both coat tails.',
  },
  {
    ...outpost,
    id: 'cave',
    issue: '#10',
    scene: 'tenement',
    seed: 3,
    room: 33,
    check: 'Move through the middle of Tenement room 33 and check cover and clear paths.',
  },
  {
    ...outpost,
    id: 'arrival',
    issue: '#13',
    zone: 'zone0_prologue',
    check: 'Watch one orbit in three seconds and check when the HUD returns.',
  },
  {
    ...outpost,
    id: 'arrival-before',
    issue: '#13',
    zone: 'zone0_prologue',
    check: 'Compare the previous two turns in six seconds.',
  },
  {
    ...outpost,
    id: 'tutorial',
    issue: 'Collex-okz1',
    zone: 'zone0_prologue',
    check: 'Follow both bends, dodge at the seam, defeat three hostiles and equip the vest to open the exit.',
  },
  {
    ...floor,
    id: 'white_void',
    hazard: 'white_void',
    check: 'In White Void, leave the spokes before the glare spreads.',
  },
  {
    ...floor,
    id: 'schematic_vellum',
    hazard: 'schematic_vellum',
    check: 'In Schematic Vellum, step onto a blank square before the grid rises.',
  },
  {
    ...floor,
    id: 'frost_monolith',
    hazard: 'frost_monolith',
    check: 'In Frost Monolith, leave the frost before it builds chill.',
  },
  {
    ...floor,
    id: 'splintered_web',
    hazard: 'splintered_web',
    check: 'In Splintered Web, step off the plate before the floor breaks.',
  },
  {
    ...floor,
    id: 'astrolabe_abyss',
    hazard: 'astrolabe_abyss',
    check: 'In Astrolabe Abyss, dodge through the amber ring after the blue arrows.',
  },
  {
    ...floor,
    id: 'synaptic_cortex',
    hazard: 'synaptic_cortex',
    check: 'In Synaptic Cortex, watch for three pulses and clear the circle.',
  },
  { ...outpost, id: 'talk', issue: '#16', check: 'Press B for Kroll, listen to the typing and try Skip.' },
  {
    ...outpost,
    id: 'action-gear',
    issue: 'Collex-t2cr',
    scene: 'tenement',
    level: 25,
    check:
      'Inspect the fifteen builds and seven Sector V trophies in the bag. Try 1–4, then swap gear and check the skill bar.',
  },
  {
    ...outpost,
    id: 'sector-relics',
    issue: 'Collex-7nnw',
    scene: 'tenement',
    level: 24,
    check:
      'You wear five of the nine relics of Sectors II to IV; the other four are in the bag. Read each text, then fight: dodge through an attack, run 8 m and hit, pause and hit, use a stim, and try the shotgun at a wall and the rifle for the ice columns. Judge whether each one changes how you fight and shows its own floor mark.',
  },
  {
    ...outpost,
    id: 'skill',
    issue: 'Collex-yvd4',
    weapon: 'baton',
    check: 'Hover over ARC on the dock and compare its granting item with the equipped baton.',
  },
  {
    ...outpost,
    id: 'health',
    issue: 'Collex-g4g8',
    check: 'Check the striped low-health bar, then press Q to heal and compare the normal display.',
  },
  {
    ...outpost,
    id: 'walk',
    issue: '#20',
    check: 'Hold W or an arrow key to walk at 2 m/s and check foot contact.',
  },
  {
    ...outpost,
    id: 'flicker',
    issue: 'Collex-v3ni.9',
    check: 'Watch the outpost lights for distracting changes in brightness.',
  },
  {
    ...outpost,
    id: 'foundry',
    issue: 'Collex-ljlz.10',
    scene: 'foundry',
    level: 8,
    weapon: 'rifle',
    check: 'Fight through Sodium Lightbox and judge how much time you have to evade hits.',
  },
  {
    ...outpost,
    id: 'vanguard',
    issue: 'Collex-l1p7.4',
    profile: 'vanguard_breacher',
    check: 'Open inventory and remove armor to check the red shoulder guard.',
  },
  {
    ...outpost,
    id: 'arc',
    issue: 'Collex-l1p7.4',
    profile: 'arc_technician',
    weapon: 'baton',
    check: 'Check the blue capacitors with and without the baton equipped.',
  },
  {
    ...outpost,
    id: 'optic',
    issue: 'Collex-l1p7.4',
    profile: 'optic_marksman',
    weapon: 'rifle',
    check: 'Check the amber sight and rifle as you turn.',
  },
  {
    ...outpost,
    id: 'sizes',
    issue: 'Collex-8zjd',
    check:
      'Open Pause, Settings, Skills and a station. Check padding, width and button height at your screen size.',
  },
  {
    ...outpost,
    id: 'colors',
    issue: 'Collex-zyyb',
    check:
      'Open Settings, Options, and switch the UI skin. Compare the bag, a station and the skills in both skins.',
  },
  {
    ...outpost,
    id: 'light-prism',
    issue: 'Collex-zopz',
    level: 16,
    weapon: 'rifle',
    look: 'polarized_prism',
    check: 'In Polarized Prism, judge the ruby light and check that attack warnings stand out.',
  },
  {
    ...outpost,
    id: 'light-triptych',
    issue: 'Collex-zopz',
    level: 14,
    weapon: 'rifle',
    look: 'triptych_monolith',
    check: 'In Triptych Monolith, judge the darker floor and the white light.',
  },
  {
    ...outpost,
    id: 'light-bloom',
    issue: 'Collex-zopz',
    level: 12,
    weapon: 'rifle',
    look: 'bloom_gallery',
    check: 'In Bloom Gallery, judge the lilac light that replaces magenta.',
  },
  {
    ...outpost,
    id: 'light-cortex',
    issue: 'Collex-zopz',
    level: 24,
    weapon: 'rifle',
    look: 'synaptic_cortex',
    check: 'In Synaptic Cortex, judge the neutral light on the dark floor.',
  },
  {
    ...outpost,
    id: 'light-collapse',
    issue: 'Collex-zopz',
    level: 24,
    weapon: 'rifle',
    depth: 4,
    check: 'In Outpost V, judge the neutral light on the dark floor.',
  },
  {
    ...outpost,
    id: 'overlay-words',
    issue: 'Collex-1sis',
    zone: 'zone0_prologue',
    check:
      'On arrival, watch the title, the story lines and the task appear word by word and judge the soft tone.',
  },
  {
    ...outpost,
    id: 'level-up',
    issue: 'Collex-pyxm.6',
    scene: 'tenement',
    check:
      'In Debug → Sandbox press +1 CHARACTER LEVEL. Judge the ring, the sound and the line, then open GEAR to read what is new.',
  },
  {
    ...outpost,
    id: 'passive-cues',
    issue: 'Collex-49no.12',
    scene: 'tenement',
    level: 24,
    check:
      'Dodge into a shot, then let a killing hit land. Judge the cold ring and glance of the deflected shot, and the amber ring and discharge when the capacitor saves you.',
  },
  {
    ...outpost,
    id: 'hit-flash',
    issue: 'Collex-euce',
    scene: 'tenement',
    check:
      'Hit single enemies and a group. A struck enemy lights up warm for a moment; judge strength and colour. With Reduce flashing on, none lights up.',
  },
  {
    ...outpost,
    id: 'combo-effects',
    issue: 'Collex-iaxi',
    scene: 'tenement',
    level: 12,
    weapon: 'baton',
    check:
      'Eight enemies carry burn, poison, shock or cold. Judge the four patterns. Then use skills 1 to 4 (burn, poison, shock, cold) on them: two ailments on one enemy set off a combo. Judge each effect and its sound, and the floor mark of the slag cloud (burn on a poisoned enemy).',
  },
  {
    ...outpost,
    id: 'item-texts',
    issue: 'Collex-u4as',
    level: 24,
    check:
      'Open the bag. Four paradox items name their gain and their price; three armour pieces show a burn, poison or shock resistance. Equip some and check the comparison.',
  },
  {
    ...outpost,
    id: 'calm-opening',
    issue: 'Collex-y82n.2',
    look: 'corroded_noir',
    check:
      'Fight along the first floor of Corroded Noir with the starter halberd. Judge whether the start is fair and still exciting; heavy enemies and elites first appear 80 m from the entrance.',
  },
  {
    ...outpost,
    id: 'level-gap',
    issue: 'Collex-l1l1.4',
    level: 5,
    weapon: 'rifle',
    look: 'amber_dew',
    check:
      'Fight in Amber Dew at level 5, then load a level 10 character in Debug → Sandbox and return. Judge whether enemies far above the character are out of reach and enemies of a similar level fair.',
  },
  {
    ...outpost,
    id: 'loot-filter',
    issue: 'Collex-7jn.4.2',
    scene: 'tenement',
    level: 12,
    check:
      'Twelve items of all tiers lie around you. Open Pause → Settings → Loot filter, try the presets and an own rule, then compare names, light beams and sounds. Decide whether Artifacts, paradox items and the first item of a type stay always visible.',
  },
  {
    ...outpost,
    id: 'telemetry-wall',
    issue: 'Collex-q5vp.16',
    check:
      'You stand at the telemetry wall of Outpost I. Check the three lit plaques, then open it with F or L and read the panel.',
  },
  {
    ...outpost,
    id: 'hub-crew',
    issue: 'Collex-2dt.4.1',
    check:
      'Walk through Outpost I and watch the crew for a minute. Judge whether they walk, stop and work naturally and stand where you can talk to them.',
  },
  {
    ...outpost,
    id: 'outpost-iii',
    issue: 'Collex-8868.9',
    level: 30,
    depth: 2,
    check:
      'Try the shop and the optics bench of Outpost III: make and tune a lens, insert it into the Tier 5 chest and take it out. Judge order, wording and prices.',
  },
  {
    ...outpost,
    id: 'outpost-v-closed',
    issue: 'Collex-8868.9',
    level: 30,
    depth: 4,
    check:
      'You have no ENTROPY. Open the bench of Outpost V and judge whether the hint makes clear how to earn it.',
  },
  {
    ...outpost,
    id: 'outpost-v',
    issue: 'Collex-8868.9',
    level: 30,
    depth: 4,
    check:
      'You carry 40 ENTROPY. Use the shop and the bench of Outpost V: calibrate, imbue the Tier 5 chest, reforge the Tier 6 chest and forge a new item. Judge order, wording and prices.',
  },
  {
    ...outpost,
    id: 'grade-noir',
    issue: 'Collex-4zd.4.2',
    look: 'corroded_noir',
    graded: true,
    check: 'In Corroded Noir, judge the drained colours and check that enemies and warnings stand out.',
  },
  {
    ...outpost,
    id: 'grade-blueprint',
    issue: 'Collex-4zd.4.2',
    level: 5,
    look: 'cyanotype_vault',
    graded: true,
    check: 'In Cyanotype Vault, judge the deep blue over floor and walls.',
  },
  {
    ...outpost,
    id: 'grade-sodium',
    issue: 'Collex-4zd.4.2',
    level: 9,
    weapon: 'rifle',
    scene: 'foundry',
    graded: true,
    check: 'In Sodium Lightbox, judge the paler amber and the calmer turquoise paint.',
  },
  {
    ...outpost,
    id: 'grade-abyss',
    issue: 'Collex-4zd.4.2',
    level: 24,
    weapon: 'rifle',
    look: 'astrolabe_abyss',
    graded: true,
    check: 'In Astrolabe Abyss, judge the cold violet shadows.',
  },
  {
    ...outpost,
    id: 'finale-daylight',
    issue: 'Collex-19u.2.3',
    level: 30,
    weapon: 'rifle',
    look: 'wet_room_finale',
    check:
      'In the last arena, walk round the chair and turn the camera. Judge the slabs with their round openings onto daylight, and check that enemies and warnings on the dark floor stand out as before.',
  },
  {
    ...outpost,
    id: 'slow-notice',
    issue: 'Collex-bwbi',
    check:
      'Read the question at the top, open the pause menu and answer it there with keyboard or controller. A review stores no answer: LOWER QUALITY only reloads it.',
  },
] as const;
export type Review = (typeof reviews)[number];
export function resolveReview(search: string) {
  if (!debugViewAvailable(search)) return;
  const id = new URLSearchParams(search).get('review');
  return reviews.find((r) => r.id === id);
}
// Fixed for this document. Changing history cannot switch persistence on during a review.
export const activeReview = resolveReview(globalThis.location?.search ?? '');
