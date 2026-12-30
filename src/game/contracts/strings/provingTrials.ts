import type { TrialId } from '../../../sim/world/provingTrials.data';
import type { TrialHudPhase, TrialHudState } from '../provingTrial';

const names: Readonly<Record<TrialId, string>> = {
  vanguard_breacher: 'BREACHER',
  arc_technician: 'TECHNICIAN',
  optic_marksman: 'MARKSMAN',
};

const teaches: Readonly<Record<TrialId, string>> = {
  vanguard_breacher: 'Dodge through the strike, then answer it.',
  arc_technician: 'Skill first, weapon second, in that order.',
  optic_marksman: 'Take a position and hold it still.',
};

const orders: Readonly<Record<TrialHudState['beat'], string>> = {
  dodge: 'DODGE THROUGH THE STRIKE',
  hold: 'STAND STILL IN THE RING',
  skill: 'USE A SKILL',
  weapon: 'HIT THE TARGET',
};

const phases: Readonly<Record<Exclude<TrialHudPhase, 'off' | 'live'>, string>> = {
  waiting: 'STEP INTO THE BAY RING',
  demo: 'WATCH. THIS ONE IS FREE',
  cleared: 'ROOM CLEARED',
  outside: 'RETURN TO THE BAY',
  done: 'TRIAL PASSED. NOTHING WAS PAID',
  left: 'TRIAL ENDED. YOUR HEALTH IS YOURS AGAIN',
};

export const provingTrials = {
  names,
  teaches,
  title: 'CHASSIS TRIAL',
  card: (id: TrialId) => `TRIAL // ${names[id]}`,
  order: (s: Pick<TrialHudState, 'phase' | 'beat'>): string =>
    s.phase === 'live' ? orders[s.beat] : s.phase === 'off' ? '' : phases[s.phase],
  room: (room: number, rooms: number) => `ROOM ${room} OF ${rooms}`,
  incoming: (n: number) => `INCOMING ${n}`,
  retry: (n: number) => `RETRY ${n} // SAME ROOM`,
  rounds: (done: number, of: number) => `Round ${Math.min(done + 1, of)} of ${of}`,
  held: (tenths: number) => `Held ${tenths * 10}%`,
  start: 'START TRIAL',
  again: 'RUN IT AGAIN',
  leave: 'LEAVE TRIAL',
  passed: 'PASSED',
  open: 'NOT PASSED',
  terms: 'Three short rooms in the bay. Health, energy and stims are on loan. The pay is nothing.',
} as const;
