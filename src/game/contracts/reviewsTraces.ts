import { outpost } from './reviewsCombat';

const fight = { ...outpost, issue: 'Collex-pmil.5', level: 10 } as const;

/** What a fight leaves on the floor (change grit-and-line). Part of `reviews`. */
export const traceReviews = [
  {
    ...fight,
    id: 'fight-traces',
    weapon: 'shotgun',
    look: 'corroded_noir',
    check:
      'You cannot die. Kill the crowd, then look at the floor. The shotgun throws shells beside you and pits the floor behind the enemies. Your bag (I) holds one weapon of each class: the rifle leaves thin cases and long scrapes, the hammer cracks and rubble, the baton crooked burn marks, the floodlight broken glass. Blow up a red barrel for a large burn. Judge whether the place looks fought over, whether paint, drops and attack marks stay clearer than any trace, and whether you would ever take one for a drop. Traces stay until newer ones need their place. The lowest quality level shows none.',
  },
  {
    ...fight,
    id: 'fight-traces-white',
    weapon: 'halberd',
    look: 'white_void',
    check:
      'The same on a white floor, starting with the hammer: cracked impacts and grey rubble. Judge whether the traces look like damage and not like dirt on the picture, and whether warnings and drops stay clearer.',
  },
] as const;
