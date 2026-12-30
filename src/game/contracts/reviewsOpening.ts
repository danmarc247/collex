import { outpost } from './reviewsCombat';

/** Hero, first steps and arrival. Part of `reviews`. */
export const openingReviews = [
  {
    ...outpost,
    id: 'dialogue-room',
    issue: 'Dialogue room',
    scene: 'reference',
    check: 'Approach any speaker in Corroded Noir. Select a hub and story state to test dialogue.',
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
    id: 'step-sounds',
    issue: 'Collex-4d00',
    check:
      'Turn music and ambience down, then run on different floors. Left and right steps should sound slightly different, like two feet, without a limp.',
  },
  {
    ...outpost,
    id: 'still-marks',
    issue: 'Collex-fx6w',
    scene: 'tenement',
    level: 12,
    check:
      'Turn Reduced motion on in the settings and let enemies attack. Their floor marks fill up, but the stripes stand still and nothing flashes on the strike. Judge whether you still see when the hit lands. Turn it off to compare.',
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
    room: 3,
    check: 'Move through the middle of Tenement room 3 and check cover and clear paths.',
  },
  {
    ...outpost,
    id: 'arrival-before',
    issue: '#13',
    zone: 'zone0_prologue',
    check:
      'Compare the previous opening: one turn in three seconds. The new one makes two turns in five seconds.',
  },
  {
    ...outpost,
    id: 'tutorial',
    issue: 'Collex-okz1',
    zone: 'zone0_prologue',
    check: 'Follow both bends, dodge at the seam, defeat three hostiles and equip the vest to open the exit.',
  },
] as const;
