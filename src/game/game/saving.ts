/** Starting and saving the character: on request, every few seconds, and when the page is left. */
import { toSave } from '../../sim/save';
import type { Sim } from '../../sim/sim';
import {
  type CharacterSession,
  persistCharacter,
  reloadAndStart,
  type StartRequest,
} from '../characterSession';
import type { Flow } from '../flow';
import type { GameModules } from '../modules';
import { GAME } from './tuning.data';

export interface Saving {
  /** The player starts. False when the page reloads instead, because another character was chosen. */
  begin(request: StartRequest): boolean;
  /** Stores the character now. */
  persist(): Promise<void>;
  /** Time played since the last call; saves now and then. */
  played(seconds: number): void;
}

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
}): Saving {
  const { sim, session, flow, modules } = deps;
  let sinceSave = 0;
  let failures = 0;
  let reported = Promise.resolve();

  async function persist(): Promise<void> {
    sinceSave = 0;
    if (!deps.useSaves) return;
    const seen = deps.seenBeatIds();
    const data = () => (seen.size > 0 ? toSave(sim, { seenBeatIds: [...seen] }) : toSave(sim));
    // Start the write synchronously for pagehide. Report overlapping results in request order.
    const write = persistCharacter(session, data, modules.narrator).catch(() => false);
    reported = Promise.all([reported, write]).then(([, ok]) => {
      if (ok === undefined) return;
      const warned = failures >= 2;
      failures = ok ? 0 : failures + 1;
      const visible = failures >= 2;
      if (visible !== warned) deps.saveWarning(visible);
    });
    return reported;
  }

  return {
    begin(request) {
      if (deps.testMode) return true;
      if (flow.state === 'title' && session.plan() === 'reload') {
        void persist();
        reloadAndStart(request);
        return false;
      }
      if (deps.canBegin && !deps.canBegin()) return false;
      session.begin();
      return true;
    },
    persist,
    played(seconds) {
      sinceSave += seconds;
      if (sinceSave > GAME.autosave) void persist();
    },
  };
}
