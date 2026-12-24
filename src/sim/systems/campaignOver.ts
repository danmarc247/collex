/** Whether the campaign is over: the Pale Sovereign is down, or the story has reached another ending. */
import type { Sim } from '../world/sim';

type WithFinale = Sim & { finaleBossDefeated?: boolean };

/** Marks the Sector V Finale End Boss as defeated, unlocking Post-Finale Lv 30 Campaign Freeroam. */
export function recordFinaleBossDefeated(sim: Sim): boolean {
  (sim as WithFinale).finaleBossDefeated = true;
  return true;
}

export function isFinaleBossDefeated(sim: Sim): boolean {
  return Boolean((sim as WithFinale).finaleBossDefeated);
}

/** Sims whose story has reached an ending. The story's own save remembers it, so this is told anew after loading. */
const storyOver = new WeakSet<Sim>();

export function recordStoryOver(sim: Sim): void {
  storyOver.add(sim);
}

/** Lv 30 freeroam in all Sectors: after every ending, whether the last boss was defeated or refused. */
export function isPostFinaleFreeroam(sim: Sim): boolean {
  return isFinaleBossDefeated(sim) || storyOver.has(sim);
}
