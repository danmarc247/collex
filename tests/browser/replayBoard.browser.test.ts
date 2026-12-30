/** The replay board in the real HUD, fed by the real simulation, at both kinds of gate panel. */
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/game/base.css';
import { createOutpostFeed } from '../../src/game/contracts/outpostFeed';
import { buildSector1GateState } from '../../src/game/contracts/sector1Gate';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../src/game/hud/state';
import { createSim, destroySim } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { activeContract, getOnboardingStage } from '../../src/sim/systems';
import type { SimInternal } from '../../src/sim/systems/internal';
import { type Command, noActions } from '../../src/sim/world/actions';
import { Run } from '../../src/sim/world/traits';
import { ROUTE, saveAt } from '../unit/fixtures/campaignRoute';

const shots = import.meta.env.VITE_REVIEW_SHOTS;
const opened: string[] = [];
let host: HTMLElement;
let store: ReturnType<typeof createHudStore>;
let hud: Hud;
let sim: SimInternal;
let feed: ReturnType<typeof createOutpostFeed>;

/** Shows what the simulation says now, as the game does every frame. */
function show(): void {
  const run = sim.world.get(Run);
  const inHub = run?.scene === 'hub';
  const patch: Partial<HudState> = {
    ...feed(sim),
    onboardingStage: getOnboardingStage(sim),
    flow: 'playing',
    scene: run?.scene ?? 'hub',
    depth: run?.depth ?? 0,
    sector1Gate: inHub && run.depth === 0 ? buildSector1GateState(sim) : null,
    contract: inHub ? null : activeContract(sim),
    openStation: inHub ? 'gate' : null,
  };
  store.setState(patch);
}
const send = (command: Command) => {
  step(sim, { ...noActions(), commands: [command] });
  show();
};
const get = (id: string) => host.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
const press = (id: string) => {
  const button = get(id);
  if (!button) throw new Error(`missing ${id}`);
  button.click();
};
const shot = async (name: string) => {
  await new Promise((r) => requestAnimationFrame(r));
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
};

beforeEach(async () => {
  await page.viewport(1280, 720);
  host = document.createElement('div');
  document.body.append(host);
  sim = createSim({ seed: 7, scene: 'hub', save: saveAt(4, { cleared: 3, level: 27 }) }) as SimInternal;
  feed = createOutpostFeed(() => null);
  store = createHudStore();
  const intents: HudIntents = {
    command: send,
    flow: () => {},
    openStation: () => {},
    openHubService: (id) => opened.push(id),
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  hud = createHud(host, store, intents);
  store.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: true } });
});
afterEach(() => {
  hud.dispose();
  host.remove();
  destroySim(sim);
});

describe.each([ROUTE[0], ROUTE[4]])('the gate of $name', (stop) => {
  const hub = { type: 'travel_hub', hubId: stop?.hub as 'hub_foundry' } as const;

  test('offers an ordinary replay first, then three contracts with threat and reward', async () => {
    send(hub);
    const panel = host.querySelector<HTMLElement>('[data-testid=station-panel]') ?? host;
    const buttons = [...panel.querySelectorAll<HTMLButtonElement>('.gate button')];
    expect(buttons[0]?.dataset.testid).toBe('board-replay');
    expect(buttons.slice(1, 4).map((b) => b.dataset.testid)).toEqual([
      'board-contract-0',
      'board-contract-1',
      'board-contract-2',
    ]);
    for (const b of buttons.slice(1, 4)) {
      expect(b.querySelector('.board-threat')?.textContent).toMatch(/\w+\.$/);
      expect(b.querySelector('.board-reward')?.textContent).toMatch(/^Pays: /);
      expect(b.scrollWidth).toBeLessThanOrEqual(b.clientWidth);
    }
    // The ways out of this gate are still there.
    expect(host.querySelector('[data-testid=gate-hub-transit]')).not.toBeNull();
    await shot(`gate-${stop?.depth}`);
    const { violations } = await axe.run(panel, {
      rules: { 'label-content-name-mismatch': { enabled: true }, region: { enabled: false } },
    });
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`))).toEqual([]);
  });

  test('one press starts the ordinary replay', () => {
    send(hub);
    press('board-replay');
    expect(sim.world.get(Run)?.scene).not.toBe('hub');
    expect(get('contract-chip')?.hidden).toBe(true);
  });

  test('a picked Zone of another Sector takes the contract, and play shows it', async () => {
    send(hub);
    press('board-zone-white_void');
    expect(get('board-zone-white_void')?.getAttribute('aria-pressed')).toBe('true');
    expect(get('board-replay')?.textContent).toContain('WHITE VOID');
    expect(document.activeElement).toBe(get('board-replay'));
    const picked = get('board-contract-1')?.dataset.contract;
    const name = get('board-contract-1')?.firstChild?.textContent;
    press('board-contract-1');
    expect(activeContract(sim)).toMatchObject({ zoneId: 'white_void', contracts: [picked] });
    expect(get('contract-chip')?.checkVisibility()).toBe(true);
    expect(get('contract-name')?.textContent).toBe(`CONTRACT // ${name}`);
    expect(get('contract-reward')?.textContent).toMatch(/^Pays: /);
    await shot(`chip-${stop?.depth}`);

    // Back at the gate the open run goes on with what it began with.
    send(hub);
    expect(get('board-replay')?.textContent).toMatch(/^GO ON \/\/ WHITE VOID/);
    expect(get('board-replay')?.textContent).toContain(String(name));
    expect(get('board-contract-0')).toBeNull();
    await shot(`open-${stop?.depth}`);
  });
});

test('the same ten services stay folded at each gate until requested', () => {
  for (const stop of ROUTE) {
    send({ type: 'travel_hub', hubId: stop.hub as 'hub_foundry' });
    const services = host.querySelector<HTMLDetailsElement>('[data-testid=shared-services]');
    expect(services?.open).toBe(false);
    services?.querySelector('summary')?.click();
    expect(services?.open).toBe(true);
    opened.length = 0;
    for (const button of services?.querySelectorAll('button') ?? []) button.click();
    expect(opened).toEqual([
      'merchant',
      'stash',
      'calibration',
      'proptable',
      'dubbing',
      'vending',
      'gaffer',
      'supervisor',
      'bounties',
      'telemetry',
    ]);
  }
});

test('before 15 clears the gate looks as it always did', () => {
  destroySim(sim);
  sim = createSim({ seed: 7, scene: 'hub', save: saveAt(4, { cleared: 2, level: 26 }) }) as SimInternal;
  show();
  expect(get('replay-board')).toBeNull();
  expect(get('shared-services')).toBeNull();
  expect(get('gate-zone-splintered_web')).not.toBeNull();
});
