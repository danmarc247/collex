import { outpost } from './reviewsCombat';

/** Texts, cues, stations and settings. Part of `reviews`. */
export const comfortReviews = [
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
    id: 'gear-bench',
    issue: 'Collex-4gps',
    check:
      'You stand on the glowing pad: press F and look at the rig in the character sheet. Then calibrate your weapon at the proptable. Judge the sparks and ring at the bench, the sound, and the raised numbers in the panel. With Reduced motion on, only a still ring shows.',
  },
  {
    ...outpost,
    id: 'field-supplies',
    issue: 'Collex-dj1g',
    look: 'ferrofluid_forge',
    level: 12,
    check:
      'You stand hot on a ferrofluid pool with coolant vials, traction cleats and a heat shield. The cleats strap on at once and a vial breaks when the rig would overheat. Run over the pool: judge the drift, both sounds, the blue sparks and what the dock says beside the heat meter about shield, vials and cleats. Pointing at a bar names it.',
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
    id: 'support-roles',
    issue: 'Collex-hbji',
    scene: 'tenement',
    level: 9,
    weapon: 'rifle',
    check:
      'Four support enemies stand round you, each with a hurt enemy behind it: a shield plate (shoot it from the front, then from behind), a gun on three legs (three shots along a marked line), an antenna (dashed line to the one it repairs; any hit stops it) and a tall stack of cracked slats that opens like gills (circles fill, then two enemies stand there; a kill or a stagger stops it). Judge whether you tell them apart at a glance and hear what each one does. You cannot die.',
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
      'Fight along the first floor of Corroded Noir with the starter halberd. Judge whether the start is fair and still exciting. Heavy enemies and elites stay at least 34 m from the entrance.',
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
      'Twelve items of all tiers lie around you. Hover or focus a full gear label to check the gains and losses before picking it up. Open Pause → Settings → Loot filter, try the presets and a custom rule, then compare names, borders (dashed, solid, double by tier), light beams and sounds. Decide whether Artifacts, paradox items and the first item of a type stay always visible.',
  },
  {
    ...outpost,
    id: 'telemetry-wall',
    issue: 'Collex-q5vp.16',
    check:
      'You stand at the telemetry wall of Outpost I. Check the three lit plaques, then open it with F or L and read the panel: 27 rares, a fastest run of 13:25, three cleared Zones. Then use the Compliance Terminal next to the hologram: nobody stands in front of its screen, and Sector Directives says 3 / 15.',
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
    id: 'locked-store',
    issue: 'Collex-fsdt.7',
    scene: 'tenement',
    level: 3,
    seed: 1,
    look: 'subdeck_media',
    point: 'store',
    check:
      'The enemies in front of you with an arrow over them guard a locker with a padlock: the ring on the map shows it, up to 26 m of walking away. Kill all of them: the lock springs open and drops one item and one stim. The ring turns into a grey cross. Check that you can tell the guards apart, and judge whether the detour is worth it.',
  },
  {
    ...outpost,
    id: 'rigged-offer',
    issue: 'Collex-fsdt.7',
    scene: 'tenement',
    level: 5,
    seed: 7,
    look: 'cyanotype_vault',
    point: 'offer',
    check:
      'Step up to the cart under the warning sign. The card shows the item and the price. Take it: Friction rises by 10 and an elite pack attacks. Judge whether the price is clear beforehand and whether you would take it. Walk away on a second try: nothing happens.',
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
  {
    ...outpost,
    id: 'enemy-steps',
    issue: 'Collex-8an',
    scene: 'tenement',
    level: 3,
    check:
      'Let enemies chase you and watch their feet and knees: steps should fit the speed and boots should not slide. The MODELS tab here shows every figure alone, with its clips and limits.',
  },
  {
    ...outpost,
    id: 'light-walls',
    issue: 'Collex-cfa.3.3',
    level: 5,
    look: 'corroded_noir',
    check:
      'You stand before a light wall 9 m tall. Zoom out and tilt the camera down to see all of it, then turn the camera once round. Judge size, brightness and the light on the floor, and walk behind it: it must never hide the fight. Debug → LIVE STATE lists the others.',
  },
] as const;
