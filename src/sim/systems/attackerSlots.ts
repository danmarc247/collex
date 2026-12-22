/** At most a few enemies attack in melee at once; bosses and elites are served first. Spec: combat-fairness. */

export const MAX_MELEE_ATTACKERS = 6;

/** Places for one simulation step. Fill it before the enemy loop, then ask once per attack start. */
export class AttackerSlots {
  private busy = 0;
  private reserved = 0;

  reset(): void {
    this.busy = 0;
    this.reserved = 0;
  }

  /** A melee attack is already in its wind-up or strike. */
  addRunning(): void {
    this.busy++;
  }

  /** A boss or elite could start a melee attack in this step. */
  reserve(): void {
    this.reserved++;
  }

  /** Takes a place when one is free for this enemy. */
  take(first: boolean): boolean {
    if (this.busy + (first ? 0 : this.reserved) >= MAX_MELEE_ATTACKERS) return false;
    this.busy++;
    if (first && this.reserved > 0) this.reserved--;
    return true;
  }
}
