export type SimPhaseStage =
  'pre_input' | 'commands' | 'movement' | 'ai' | 'combat' | 'status' | 'world' | 'post';

/**
 * Canonical execution rank for each simulation stage within a fixed step.
 */
export const SIM_STAGE_ORDER: Readonly<Record<SimPhaseStage, number>> = {
  pre_input: 0,
  commands: 1,
  movement: 2,
  ai: 3,
  combat: 4,
  status: 5,
  world: 6,
  post: 7,
};

export interface SimPhase<TContext = unknown> {
  readonly id: string;
  readonly stage: SimPhaseStage;
  readonly order: number;
  run(ctx: TContext): void;
  dispose?(): void;
}

export interface SimPhasePipeline<TContext = unknown> {
  register(phase: SimPhase<TContext>): () => void;
  unregister(id: string): boolean;
  runAll(ctx: TContext): void;
  listPhases(): readonly { id: string; stage: SimPhaseStage; order: number }[];
  dispose(): void;
}

function comparePhases<TContext>(a: SimPhase<TContext>, b: SimPhase<TContext>): number {
  const stageDiff = SIM_STAGE_ORDER[a.stage] - SIM_STAGE_ORDER[b.stage];
  if (stageDiff !== 0) return stageDiff;

  const orderDiff = a.order - b.order;
  if (orderDiff !== 0) return orderDiff;

  // Deterministic code-unit comparison rather than locale-dependent collation.
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

/**
 * Creates a deterministic simulation phase pipeline.
 * Phases execute in ascending stage, order, and lexicographical id order.
 * The sorted execution list is cached and only rebuilt when phases change.
 */
export function createSimPhasePipeline<TContext = unknown>(): SimPhasePipeline<TContext> {
  const registered = new Map<string, SimPhase<TContext>>();
  let sortedCache: readonly SimPhase<TContext>[] | null = null;

  const ensureSorted = (): readonly SimPhase<TContext>[] => {
    if (sortedCache === null) {
      sortedCache = Array.from(registered.values()).sort(comparePhases);
    }
    return sortedCache;
  };

  const unregister = (id: string): boolean => {
    const phase = registered.get(id);
    if (!phase) return false;

    registered.delete(id);
    sortedCache = null;
    phase.dispose?.();
    return true;
  };

  const register = (phase: SimPhase<TContext>): (() => void) => {
    if (phase.id.trim().length === 0) {
      throw new Error('Simulation phase id must be a non-empty string.');
    }
    if (!Object.hasOwn(SIM_STAGE_ORDER, phase.stage)) {
      throw new Error(`Invalid simulation phase stage: "${String(phase.stage)}".`);
    }
    if (!Number.isFinite(phase.order)) {
      throw new Error(`Simulation phase "${phase.id}" order must be a finite number.`);
    }
    if (registered.has(phase.id)) {
      throw new Error(`Duplicate simulation phase id: "${phase.id}".`);
    }

    registered.set(phase.id, phase);
    sortedCache = null;

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      if (registered.get(phase.id) === phase) {
        unregister(phase.id);
      }
    };
  };

  const runAll = (ctx: TContext): void => {
    const phases = ensureSorted();
    for (const phase of phases) {
      phase.run(ctx);
    }
  };

  const listPhases = (): readonly { id: string; stage: SimPhaseStage; order: number }[] => {
    return ensureSorted().map((phase) => ({
      id: phase.id,
      stage: phase.stage,
      order: phase.order,
    }));
  };

  const dispose = (): void => {
    const snapshot = Array.from(registered.values());
    registered.clear();
    sortedCache = null;

    let firstError: unknown;
    let hasError = false;
    for (let i = snapshot.length - 1; i >= 0; i--) {
      try {
        snapshot[i]?.dispose?.();
      } catch (error) {
        if (!hasError) {
          firstError = error;
          hasError = true;
        }
      }
    }
    if (hasError) {
      throw firstError;
    }
  };

  return {
    register,
    unregister,
    runAll,
    listPhases,
    dispose,
  };
}
