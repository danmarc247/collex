import type { World } from 'koota';
import type { Actions } from './actions';
import type { Sim } from './sim';

const stages = ['commands', 'movement', 'combat', 'world'] as const;
type Stage = (typeof stages)[number];

export interface SimPhase {
  readonly id: string;
  readonly after: Stage;
  readonly order: number;
  run(sim: Sim, actions: Readonly<Actions>): void;
  dispose?(): void;
}

interface Entry {
  phase: SimPhase;
  handle: PhaseHandle;
}

// Clearing the callback also releases the world and any resources captured by the phase.
class PhaseHandle {
  constructor(public release: (() => void) | null) {}
  dispose(): void {
    this.release?.();
  }
}

// One immutable schedule per registration change. Null marks a destroyed world.
const schedules = new WeakMap<World, readonly Entry[] | null>();

function compare(a: Entry, b: Entry): number {
  const x = a.phase;
  const y = b.phase;
  return (
    stages.indexOf(x.after) - stages.indexOf(y.after) ||
    x.order - y.order ||
    (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)
  );
}

/** New phases join the next step. Disposing an entry skips even its pending turn. */
export function registerSimPhase({ world }: Sim, phase: SimPhase): { dispose(): void } {
  const schedule = schedules.get(world);
  if (schedule === null) throw new Error('Simulation is destroyed');
  if (!phase.id || !stages.includes(phase.after) || !Number.isFinite(phase.order))
    throw new Error('Invalid simulation phase id, stage or order');
  if (schedule?.some((entry) => entry.phase.id === phase.id))
    throw new Error(`Duplicate simulation phase: ${phase.id}`);
  const handle = new PhaseHandle(() => {
    handle.release = null;
    const current = schedules.get(world);
    if (current?.length === 1) schedules.delete(world);
    else if (current)
      schedules.set(
        world,
        current.filter((it) => it.handle !== handle),
      );
    phase.dispose?.();
  });
  schedules.set(world, [...(schedule ?? []), { phase, handle }].sort(compare));
  return handle;
}

export function simulationSchedule(world: World) {
  return schedules.get(world);
}

export function runPhases(entries: readonly Entry[], after: Stage, sim: Sim, actions: Actions): void {
  for (const { phase, handle } of entries) {
    if (handle.release && phase.after === after) phase.run(sim, actions);
  }
}

export function disposeSimPhases(world: World): void {
  const entries = schedules.get(world);
  schedules.set(world, null);
  if (!entries) return;
  for (const entry of entries) entry.handle.release = null;
  const errors: unknown[] = [];
  for (let i = entries.length - 1; i >= 0; i--) {
    try {
      entries[i]?.phase.dispose?.();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Simulation phase disposal failed');
}
