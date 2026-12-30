import {
  type InspectorChallenge,
  type InspectorTechnique,
  QUICK_STEPS,
} from '../../../sim/systems/rogueInspectors/types';

const techniques: Readonly<Record<InspectorTechnique, string>> = {
  volley: 'Fires three bolts at where you are heading.',
  barrage: 'Fires a ring of bolts. There is room between the lanes.',
  leap: 'Leaps onto the marked spot. Be elsewhere.',
};

const challenges: Readonly<Record<InspectorChallenge, string>> = {
  untouched: 'Take no hit from them',
  quick: `Beat them within ${QUICK_STEPS / 60} seconds`,
  dry: 'Beat them without a stim',
};

/** Clockwise from north, in steps of 45 degrees. */
const sides = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'];

export const inspectorText = {
  title: 'ROGUE INSPECTOR',
  /** Name plate over the figure and first line of the card. */
  plate: (name: string) => `INSPECTOR ${name}`,
  /** Where the rival stands, seen from the player: +x is east, +z is south, as on the map. */
  side: (dx: number, dz: number): string =>
    sides[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8] ?? '',
  technique: (id: InspectorTechnique) => techniques[id],
  challenge: (id: InspectorChallenge) => `OPTIONAL // ${challenges[id]}`,
  secondsLeft: (n: number) => `${n} s left`,
  missed: 'Missed. The fight still counts.',
  closed: (beaten: number) => `CASE CLOSED // ${beaten} SO FAR`,
  asked: (met: boolean, challenges: number) =>
    met ? `Done as asked. ${challenges} so far.` : 'Not as asked. Nobody wrote it down.',
} as const;
