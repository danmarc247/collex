/** The fuse of a slag canister: the time in which it warns before it blows up. */

interface Fused {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly detonated: boolean;
  /** Steps until the blast; below 0 while the fuse is not lit. */
  fuseSteps: number;
  fuseTotal: number;
}
type Ignited = { type: 'slagIgnited'; canisterId: string; x: number; z: number; fuseSteps: number };

/** Lights the fuse, unless it burns already. True when this lit it. */
export function igniteSlagCanister(
  state: { readonly events: { push(e: Ignited): unknown } },
  canister: Fused,
  steps: number,
): boolean {
  if (canister.detonated || canister.fuseSteps >= 0) return false;
  canister.fuseSteps = steps;
  canister.fuseTotal = steps;
  const { id: canisterId, x, z } = canister;
  state.events.push({ type: 'slagIgnited', canisterId, x, z, fuseSteps: steps });
  return true;
}

/** Burns every lit fuse down by one step and blows up the canisters whose fuse ended. */
export function stepSlagFuses<C extends Fused, S extends { readonly slagCanisters: C[] }>(
  state: S,
  detonate: (state: S, canister: C) => void,
): void {
  const lit = state.slagCanisters.filter((c) => !c.detonated && c.fuseSteps >= 0);
  const due = lit.filter((c) => {
    c.fuseSteps = Math.max(0, c.fuseSteps - 1);
    return c.fuseSteps === 0;
  });
  for (const canister of due) detonate(state, canister);
}
