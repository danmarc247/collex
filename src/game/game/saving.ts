/** Starting and saving the character: on request, every few seconds, and when the page is left. */

import { observeCombatHot } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import { localSession } from '../contracts/simTransport';
import type { Flow } from '../flow';
import { claimSlot, createTabNotice, type SlotClaim } from '../storage';
import { type CharacterSession, persistCharacter, reloadAndStart } from './characterSession';
import type { GameModules } from './modules';
import { GAME } from './tuning.data';

export interface Saving {
  /** The player starts. False when the page reloads instead, because another character was chosen. */
  begin(): boolean;
  /** Stores the character now. */
  persist(): Promise<void>;
  /** Time played since the last call; saves now and then. */
  played(seconds: number): void;
  /** Releases any held slot lock/timer and hides the tab-conflict notice. */
  dispose(): void;
}

/** Maximum extra seconds a periodic autosave can wait for active combat to clear. */
const AUTOSAVE_COMBAT_DEFER_CAP = 18;
/** Cadence (seconds) for checking whether deferred combat has cleared. */
const COMBAT_CLEAR_CHECK_INTERVAL = 0.25;

export function createSaving(deps: {
  sim: Sim;
  session: CharacterSession;
  flow: Flow;
  modules: Pick<GameModules, 'narrator'>;
  useSaves: boolean;
  testMode: boolean;
  canBegin?(): boolean;
  saveWarning(visible: boolean): void;
  seenBeatIds(): ReadonlySet<string>;
  /** Another tab plays or has saved this character: nothing is saved from here. */
  tabConflict?(visible: boolean): void;
}): Saving {
  const { sim, session, flow, modules, tabConflict = createTabNotice() } = deps;
  let claim: SlotClaim | undefined;
  let conflict = false;
  let disposed = false;
  let sinceSave = 0;
  let combatCheckCooldown = 0;
  let failures = 0;
  let reported = Promise.resolve();

  function showConflict(visible: boolean): void {
    if (visible === conflict) return;
    conflict = visible;
    tabConflict(visible);
  }

  /** Holds the character for this tab from the moment it is played. */
  function claimCharacter(): void {
    const slot = session.saveTarget();
    if (disposed || claim || !deps.useSaves || typeof slot !== 'number') return;
    // Once the other tab is gone, a save finds out whether this one is still current.
    claim = claimSlot(slot, (blocked) => {
      if (disposed) return;
      if (blocked) showConflict(true);
      else void persist();
    });
  }

  async function persist(): Promise<void> {
    sinceSave = 0;
    combatCheckCooldown = 0;
    if (disposed || !deps.useSaves || claim?.blocked()) return;
    const seen = deps.seenBeatIds();
    const data = () => localSession(sim).save(seen.size > 0 ? { seenBeatIds: [...seen] } : undefined);
    // Start the write synchronously for pagehide. Report overlapping results in request order.
    const write = persistCharacter(session, data, modules.narrator).catch(() => false);
    reported = Promise.all([reported, write]).then(([, ok]) => {
      if (disposed || ok === undefined) return;
      showConflict(ok === 'conflict');
      if (ok === 'conflict') return;
      const warned = failures >= 2;
      failures = ok ? 0 : failures + 1;
      const visible = failures >= 2;
      if (visible !== warned) deps.saveWarning(visible);
    });
    return reported;
  }

  return {
    begin() {
      if (disposed) return false;
      if (deps.testMode) return true;
      const plan = session.plan();
      if (plan === 'empty') return false;
      if (flow.state === 'title' && plan === 'reload') {
        void reloadAndStart(persist());
        return false;
      }
      if (deps.canBegin && !deps.canBegin()) return false;
      session.begin();
      claimCharacter();
      return true;
    },
    persist,
    played(seconds) {
      if (disposed) return;
      sinceSave += seconds;
      if (sinceSave <= GAME.autosave) return;
      if (sinceSave <= GAME.autosave + AUTOSAVE_COMBAT_DEFER_CAP) {
        if (combatCheckCooldown > 0) {
          combatCheckCooldown -= seconds;
          return;
        }
        if (observeCombatHot(sim, GAME.combatRange)) {
          combatCheckCooldown = COMBAT_CLEAR_CHECK_INTERVAL;
          return;
        }
      }
      void persist();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      claim?.dispose();
      claim = undefined;
      showConflict(false);
    },
  };
}
