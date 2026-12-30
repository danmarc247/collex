/** What stands in for the test hooks in the published game. */
import type { Flow } from '../flow';
import type { Game } from './types';

type Hooks = Omit<
  Game,
  'save' | 'zoneTension' | 'deployZone' | 'setMusicDriver' | 'hotSwapViews' | 'dispose'
>;
const noop = () => {};
const asyncNoop = async () => {};
const empty = () => ({}) as never;

export const idleHooks = (flow: Flow): Hooks => ({
  snapshot: () => ({ flow: flow.state }) as ReturnType<Game['snapshot']>,
  step: noop,
  frame: asyncNoop,
  setActions: noop,
  setCamera: asyncNoop,
  bench: () => Promise.reject(new Error('bench unavailable')),
  probe: empty,
  prologueState: empty,
  sector2State: empty,
  sector3State: empty,
});
