/** What the owner judges in a fight: hits, effects, weapons and skills. Part of `reviews`. */
export const outpost = { scene: 'hub', level: 1, weapon: 'halberd', seed: 7 } as const;

export const combatReviews = [
  {
    ...outpost,
    id: 'burst',
    issue: 'Collex-6qcg',
    scene: 'tenement',
    check: 'Sweep a group with the halberd. Check for one number per hit and readable timing.',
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
] as const;
