/** What the owner judges in a fight: hits, effects, weapons and skills. Part of `reviews`. */
export const outpost = { scene: 'hub', level: 1, weapon: 'halberd', seed: 7 } as const;

export const combatReviews = [
  {
    ...outpost,
    id: 'effect-states',
    issue: 'Collex-qkuh.7',
    check:
      'Press Play to hear a shot and explosion in different rooms and conditions. The last examples isolate local faults and a warning.',
  },
  {
    ...outpost,
    id: 'drop-room',
    level: 30,
    issue: 'Collex-p9k0.1',
    check: 'Drop a weapon or armour piece to hear its signal. Both Artifacts share one sound.',
  },
  {
    ...outpost,
    id: 'sound-comparison',
    issue: 'Collex-py2s.4',
    check:
      'Choose an effect. Click OLD then NEW to compare each take. Listen for the first strike and how it fades.',
  },
  {
    ...outpost,
    id: 'burst',
    issue: 'Collex-6qcg',
    scene: 'tenement',
    check:
      'Sweep a group with the halberd. Check for one number per hit and readable timing. The gains over you name their reason, such as “+4 Rating: kill streak” and “+12 Scrip”: judge whether you can read them in the fight.',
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
    id: 'hit-flash',
    issue: 'Collex-euce',
    scene: 'tenement',
    check:
      'Hit single enemies and a group. A struck enemy lights up warm for a moment; judge strength and colour. With Reduce flashing on, none lights up.',
  },
  {
    ...outpost,
    id: 'white-boss-fight',
    issue: 'Collex-jymz',
    level: 20,
    look: 'white_void',
    check:
      'A boss stands before you on a white floor; you cannot die. Let it hit you and hit it: both turn deep red for a moment and stay visible. Walk down the picture until the boss stands behind its bar: the bar turns see-through and stays readable. Repeat with Reduce flashing: you do not change colour.',
  },
  {
    ...outpost,
    id: 'immune-boss',
    issue: 'Collex-tlo7',
    level: 8,
    look: 'corroded_noir',
    check:
      'A boss close to its next phase stands before you; you cannot die. Hit it a few times: for almost a second it takes no damage, its body swells with light and a wire shell surrounds it. Judge whether you see why your hits do nothing. With Reduce flashing on, the brightness and the size of the shell stay the same.',
  },
  {
    ...outpost,
    id: 'map-memory',
    issue: 'Collex-jdop',
    look: 'corroded_noir',
    check:
      'Walk until a crate or an exit shows on the radar, then go behind a wall: its mark turns grey and faint, and gets its colour back when you see the place again. Compare with the tactical map. Judge whether seen and remembered are easy to tell apart.',
  },
  {
    ...outpost,
    id: 'floodlight-strobe',
    issue: 'Collex-gad.3.3',
    scene: 'tenement',
    level: 12,
    weapon: 'proptool',
    check:
      'Hold the attack: every third hit throws a light cone of 5 m. Normal enemies in it stagger and take no damage, each at most every 3 seconds. Judge reach and brightness. With Reduce flashing on, only a soft outline fades in and out.',
  },
  {
    ...outpost,
    id: 'skill-kinds',
    issue: 'Collex-7tb8',
    scene: 'tenement',
    level: 12,
    weapon: 'baton',
    check:
      'Key 1 marks a spot and strikes it 0.75 s later (hexagon), 2 sends shots back for 1 s (double ring), 3 floods a circle for 4 s, 4 makes you faster for 5 s (star). Judge whether each mark is clear, differs from enemy attacks and feels worth its energy.',
  },
  {
    ...outpost,
    id: 'pole-cannon-ring',
    issue: 'Collex-du61',
    scene: 'tenement',
    check:
      'Hold the attack with the pole-cannon. The third hit goes all around and draws a cyan ring that ends at its reach. Judge whether the ring fits the hit.',
  },
  {
    ...outpost,
    id: 'idle-wander',
    issue: 'Collex-4duw',
    scene: 'tenement',
    check:
      'A sleeping pack in sight has not noticed you. Stand still and watch it for a minute: its members stroll a few steps, rest and stroll on. Judge whether that looks natural. Walk closer: they stop, and wake as before.',
  },
  {
    ...outpost,
    id: 'heat-warning',
    issue: 'Collex-twov',
    scene: 'foundry',
    level: 7,
    check:
      'You stand in Sodium Lightbox with 66 heat, away from pools and vents. After about 4 seconds two soft tones sound and the heat meter in the dock says HEAT HIGH; after about 25 more seconds it says OVERHEAT, the alarm sounds and the heat burns you until the meter is back at 80. Judge whether you notice the warning in time and whether it annoys. Nothing blinks.',
  },
  {
    ...outpost,
    id: 'armor-loss',
    issue: 'Collex-kisy',
    scene: 'foundry',
    level: 7,
    check:
      'A Slag Brute stands beside you; you cannot die. Let its slam hit you: at the bottom left a chip says ARMOR −35% and counts down 3 seconds. Then dodge the slams or kill it: the chip goes when the time is up. Judge whether you notice it in the fight.',
  },
  {
    ...outpost,
    id: 'prism-burn',
    seed: 3,
    issue: 'Collex-ay80',
    level: 16,
    weapon: 'rifle',
    look: 'polarized_prism',
    check:
      'You stand a few steps from a ruby beam. Walk into it and stand there: you lose health, and after about 1.5 seconds you burn. Then dodge through a beam: neither happens. Judge whether the burn is fair and easy to understand.',
  },
  {
    ...outpost,
    id: 'finale-silence',
    issue: 'Collex-hz0g',
    scene: 'stacks',
    level: 30,
    weapon: 'halberd',
    check:
      'You stand in the Condenser Plenum with the twelve operatives awake; you cannot die. Swing once or twice to leave paint on the flooded floor, then stand still for 2 seconds to enter Silence and watch the four beats: chimes stutter (0 s), radio ping (4 s), emitter whine ends (6 s), and the water turns glass-flat while the paint decals hover above it (8 s). Judge the stillness, hover height and audio cues.',
  },
] as const;
