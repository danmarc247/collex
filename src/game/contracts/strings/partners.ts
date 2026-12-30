/** Words of the off-shift partners: the offer at the gate, the short call and the spoken line. */
import type { CastName, PartnerCallKind, PartnerId } from '../../../sim/systems';

/** Screen directions in eighths of a turn, clockwise from the right. The words match the arrows. */
const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'] as const;
const SIDES = [
  'RIGHT',
  'LOWER RIGHT',
  'BELOW',
  'LOWER LEFT',
  'LEFT',
  'UPPER LEFT',
  'ABOVE',
  'UPPER RIGHT',
] as const;

const casts: Readonly<Record<CastName, string>> = {
  sweep: 'WIDE SWEEP',
  ring: 'RING BLAST',
  beam: 'LONG BEAM',
  fissure: 'FLOOR CRACKS',
  pull: 'PULL',
  barrage: 'BARRAGE',
  slam: 'SLAM',
  lunge: 'LUNGE',
  shot: 'SHOT',
  circle: 'MARKED CIRCLE',
};

const castLines: Readonly<Record<CastName, readonly string[]>> = {
  sweep: ['Wide sweep. Back off or go behind it.', 'It is swinging wide. You need not be there.'],
  ring: ['Ring. Get out, or get very close.', 'A ring is charging. The middle is not safe either.'],
  beam: ['Beam. Step sideways.', 'Straight line, full power. Leave the line.'],
  fissure: ['The floor is about to open. Stand between the cracks.', 'Cracks. Mind the gaps. Use the gaps.'],
  pull: ['It pulls. Walk away early.', 'Magnet. Your suit is mostly metal.'],
  barrage: ['Barrage. Keep moving.', 'Several at once. Pick a hole.'],
  slam: ['Slam. Leave the circle.', 'Heavy one coming down. Not on you, please.'],
  lunge: ['It is about to jump. Step aside.', 'Lunge. Sideways works.'],
  shot: ['It takes aim. Break the line.', 'Shot. Find a wall.'],
  circle: ['Circle on the floor. Be elsewhere.', 'Something will arrive in that circle. Not you.'],
};

export const partners = {
  title: 'OFF-SHIFT PARTNER',
  terms:
    'One operator stays on the line for one replay. They talk. They do not fight, and nothing pays more.',
  names: { kroll: 'VESPER KROLL', solis: 'DR. MAREN SOLIS', pell: 'PELL HARGREAVE' } satisfies Record<
    PartnerId,
    string
  >,
  offers: {
    kroll: 'Marks a group that comes from behind you.',
    solis: 'Names a dangerous attack before it lands.',
    pell: 'Shows the way to the last enemies.',
  } satisfies Record<PartnerId, string>,
  trained: (runs: number, rank: number, highest: number) =>
    runs === 0
      ? 'No replays together yet.'
      : `Replays together: ${runs}. Calls earlier: step ${rank} of ${highest}.`,
  ask: 'ASK',
  dismiss: 'SEND HOME',
  waits: 'On the line for your next replay.',
  bound: (zone: string) => `On the line until ${zone} is finished.`,
  arrow: (side: number): string => ARROWS[side] ?? '',
  /** The call in a few words. It has to work without the sound and without the line. */
  call: (kind: PartnerCallKind, side: number, count: number, cast: CastName | null): string => {
    if (kind === 'cast') return cast ? casts[cast] : '';
    return `${kind === 'flank' ? `${count} FROM` : `LAST ${count}:`} ${SIDES[side] ?? ''}`;
  },
  lines: (kind: PartnerCallKind, cast: CastName | null): readonly string[] => {
    if (kind === 'cast') return cast ? castLines[cast] : [];
    return kind === 'flank'
      ? [
          'Group outside your view. They have seen you.',
          'Company behind you. It is not on the schedule.',
          'Movement at your back. More than one.',
        ]
      : [
          'A few left on the list. This way.',
          'Stock check says you missed some. Follow the arrow.',
          'Nearly empty. The rest are over there.',
        ];
  },
} as const;
