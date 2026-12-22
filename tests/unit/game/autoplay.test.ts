import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createAutoplay } from '../../../src/game/game/autoplay';
import {
  AUTOPLAY_QUERY_EVENT,
  AUTOPLAY_STATE_EVENT,
  AUTOPLAY_TOGGLE_EVENT,
} from '../../../src/game/hud/debug/autoplayBridge';
import { createSim, destroySim } from '../../../src/sim/create';

describe('autoplay switch', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const states: { enabled: boolean }[] = [];
  const onState = (ev: Event) => states.push((ev as CustomEvent<{ enabled: boolean }>).detail);
  beforeAll(() => {
    vi.stubGlobal('window', new EventTarget());
    window.addEventListener(AUTOPLAY_STATE_EVENT, onState);
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    destroySim(sim);
  });
  const toggle = (enabled?: boolean) =>
    window.dispatchEvent(new CustomEvent(AUTOPLAY_TOGGLE_EVENT, { detail: { enabled } }));

  test('requires a playing character, releases the controls when switched off, and stays silent after dispose', () => {
    const flow = createFlow(false);
    const releaseControls = vi.fn();
    const autoplay = createAutoplay({ sim, flow, releaseControls });
    expect(autoplay.enabled).toBe(false);

    toggle();
    expect(autoplay.enabled).toBe(false);
    expect(flow.state).toBe('title');
    flow.send({ type: 'START' });
    toggle();
    expect(autoplay.enabled).toBe(true);
    expect(flow.state).toBe('playing');
    expect(releaseControls).not.toHaveBeenCalled();

    toggle(true); // already on: only reports again
    toggle(false);
    expect(releaseControls).toHaveBeenCalledTimes(1);
    expect(states.map((s) => s.enabled)).toEqual([true, true, false]);

    autoplay.report(); // nothing changed
    expect(states).toHaveLength(3);
    window.dispatchEvent(new Event(AUTOPLAY_QUERY_EVENT));
    expect(states).toHaveLength(4);

    autoplay.dispose();
    toggle(true);
    expect(autoplay.enabled).toBe(false);
    expect(states).toHaveLength(4);
  });
});
