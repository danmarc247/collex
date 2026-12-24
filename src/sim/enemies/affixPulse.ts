/** Affixes that protect their enemy for the first steps of every cycle. */

/** True in the first `activeSteps` of each cycle of `cycleSteps`. */
export function isPulseActive(stepIndex: number, cycleSteps: number, activeSteps: number): boolean {
  if (cycleSteps <= 0 || activeSteps <= 0) return false;
  return Math.max(0, Math.floor(stepIndex)) % cycleSteps < activeSteps;
}

/** The invulnerability pulse of the Prism-Shielded (Sector III) and Bleached Stasis (Sector IV) affixes. */
export const isInvulnPulseActive = (
  affix: { readonly pulseCycleSteps: number; readonly pulseInvulnSteps: number } | null,
  stepIndex: number,
): boolean => !!affix && isPulseActive(stepIndex, affix.pulseCycleSteps, affix.pulseInvulnSteps);
