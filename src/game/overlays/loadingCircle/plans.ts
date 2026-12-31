import type { LoadStep } from './progress';

/** Before the title. Times from a first visit on the reference machine; every load corrects them. */
export const BOOT_STEPS = [
  { id: 'code', ms: 500 },
  { id: 'card', ms: 600 },
  { id: 'modules', ms: 500 },
  { id: 'game', ms: 500 },
  { id: 'files', ms: 1500 },
  { id: 'models', ms: 1500 },
  { id: 'build', ms: 1800 },
  { id: 'shaders', ms: 2500 },
] as const satisfies readonly LoadStep[];

/** Between two places. */
export const TRAVEL_STEPS = [
  { id: 'place', ms: 250 },
  { id: 'build', ms: 1800 },
  { id: 'shaders', ms: 2500 },
  { id: 'settle', ms: 300 },
] as const satisfies readonly LoadStep[];

export type BootStep = (typeof BOOT_STEPS)[number]['id'];
export type TravelStep = (typeof TRAVEL_STEPS)[number]['id'];

/** Cosmetic only. Each trip shuffles the operations without touching campaign randomness. */
const verbs = ['PHASING', 'FOLDING', 'TUNING', 'PURGING', 'SPLICING', 'DAMPING', 'TRACING', 'LOCKING'];
const signals = [
  'GHOST CARRIER',
  'PARALLAX BUS',
  'NULL RELAY',
  'PHANTOM CLOCK',
  'ION MESH',
  'STATIC FIELD',
  'ECHO STACK',
  'VOID CHANNEL',
];

export function machineLines<T extends string>(steps: readonly { id: T }[]): Record<T, string> {
  const result = {} as Record<T, string>;
  const operations = [...verbs];
  const targets = [...signals];
  const draw = (items: string[]) => items.splice(Math.floor(Math.random() * items.length), 1)[0];
  for (const step of steps) result[step.id] = `${draw(operations)} ${draw(targets)}`;
  return result;
}
export const BOOT_TEXT = machineLines(BOOT_STEPS);
