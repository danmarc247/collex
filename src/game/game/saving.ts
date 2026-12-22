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
  seenBeatIds(): ReadonlySet<string>;
}): Saving {
  const { sim, session, flow, modules } = deps;
  let sinceSave = 0;

  async function persist(): Promise<void> {
    sinceSave = 0;
    if (!deps.useSaves) return;
    const seen = deps.seenBeatIds();
    const data = () => (seen.size > 0 ? toSave(sim, { seenBeatIds: [...seen] }) : toSave(sim));
    await persistCharacter(session, data, modules.narrator);
  }

  return {
    begin(request) {
      if (deps.testMode) return true;
      if (flow.state === 'title' && session.plan() === 'reload') {
        void persist();
        reloadAndStart(request);
        return false;
      }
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
