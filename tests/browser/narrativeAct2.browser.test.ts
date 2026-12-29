import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { createNarrator } from '../../src/game/story/narrator';
import { createSim, destroySim } from '../../src/sim/create';
import { Clock } from '../../src/sim/world/traits';

const storyJson: object = await fetch('/story/collex.json').then((r) => r.json());

describe('Sector II Narrative & Outpost II Conversation HUD in Browser', () => {
  let host: HTMLElement;
  let store: StoreApi<HudState>;
  let chosen: number[];
  let hud: Hud;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    chosen = [];
    const intents: HudIntents = {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      uiSound: () => {},
      chooseStory: (i) => chosen.push(i),
    };
    store = createHudStore();
    hud = createHud(host, store, intents);
  });

  afterEach(() => {
    hud.dispose();
    host.remove();
  });

  test('Outpost II (depth 1) conversation renders Foundry operator headers with zero Outpost-04 leakage', () => {
    const cases: ReadonlyArray<{ speaker: string; expectedHeader: string }> = [
      { speaker: 'gaffer', expectedHeader: 'MARGUERITE OKONKWO-BELL' },
      { speaker: 'supervisor', expectedHeader: 'PHILIPPA MARROW' },
      { speaker: 'proptable', expectedHeader: 'ODALYS FRAME' },
      { speaker: 'dubbing', expectedHeader: 'TEDDY VASQUEZ-MOLL' },
      { speaker: 'gate', expectedHeader: 'LUDO FENNIMORE' },
      { speaker: 'merchant', expectedHeader: 'PELL HARGREAVE' },
    ];

    for (const c of cases) {
      store.setState({
        flow: 'playing',
        scene: 'hub',
        depth: 1,
        conversation: {
          lines: [{ speaker: c.speaker, line: 'Foundry shift diagnostics active.' }],
          choices: [{ index: 0, text: 'Acknowledge.' }],
        },
      });
      const dialogEl = host.querySelector('[data-testid=story-dialog]');
      const speakerEl = host.querySelector('[data-testid=story-speaker]');
      expect(speakerEl?.textContent).toContain(c.expectedHeader);
      expect(dialogEl?.textContent).not.toMatch(/Maren Solis|Vesper Kroll|\bclasses?\b/i);
    }
  });

  test('Sector II narrator updates Compliance/Friction deltas and dispatches intercom_sector2_* into HUD barks', () => {
    const sim = createSim({ seed: 19, scene: 'hub', depth: 1 });
    try {
      sim.world.set(Clock, { tick: 1200 });
      const narrator = createNarrator(storyJson, 19, null);

      narrator.greet(sim, 'supervisor', 'hub2_philippa_arrival');
      const conv = narrator.conversation();
      expect(conv).not.toBeNull();
      expect(conv?.choices).toHaveLength(3);

      store.setState({
        flow: 'playing',
        scene: 'hub',
        depth: 1,
        conversation: conv,
      });
      expect(host.querySelector('[data-testid=story-speaker]')?.textContent).toContain('PHILIPPA MARROW');

      for (let i = 0; i < 10; i++) {
        const next = host.querySelector<HTMLButtonElement>('[data-testid=story-continue]');
        if (!next) break;
        next.click();
      }
      // Choose option 0 and complete conversation before dispatching Sector 2 intercom
      host.querySelector<HTMLButtonElement>('[data-testid=story-choice-0]')?.click();
      expect(chosen).toEqual([0]);
      narrator.choose(0);
      const deltas = narrator.consumeFactionDeltas();
      expect(deltas.complianceDelta + deltas.frictionDelta).toBeGreaterThan(0);
      while (narrator.conversation()) {
        narrator.choose(0);
      }

      // Dispatch Sector 2 intercom into HUD barks
      const intercomLines = narrator.dispatchIntercom(sim, 'sodium_lightbox');
      expect(intercomLines.length).toBeGreaterThan(0);
      store.setState({
        flow: 'playing',
        scene: 'foundry',
        depth: 0,
        conversation: null,
        barks: intercomLines.map((l, idx) => ({ id: 900 + idx, speaker: l.speaker, line: l.line })),
      });
      expect(host.querySelector('.bark-line')?.textContent).toBe(intercomLines[0]?.line);
    } finally {
      destroySim(sim);
    }
  });
});
