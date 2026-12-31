/** Live text on the terminals of the Outposts: when it is drawn, what it says and where it stands. */
import { describe, expect, test } from 'vitest';
import { terminalFacts } from '../../../src/game/view/level/liveScreens/facts';
import { screenPlaces } from '../../../src/game/view/level/liveScreens/places';
import type { Renderer } from '../../../src/game/view/level/liveScreens/support';
import { canDrawPage } from '../../../src/game/view/level/liveScreens/support';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import type { HubBountiesState } from '../../../src/sim/systems';
import { Inventory, VendorStock } from '../../../src/sim/world/traits';

const canvas = { requestPaint() {}, getElementImageDefaultSize() {} };
const gpu = (queue: object, domElement: object = canvas) =>
  ({ domElement, backend: { isWebGPUBackend: true, device: { queue } } }) as unknown as Renderer;
const gl = (context: object, domElement: object = canvas) =>
  ({ domElement, backend: { isWebGLBackend: true, gl: context } }) as unknown as Renderer;

function outpost(depth: number): SimInternal {
  return createSim({ seed: 7, scene: 'hub', depth, skipPrologue: true } as never) as SimInternal;
}

describe('Which browser can draw page content', () => {
  // Scenario: Browser without the feature
  test('without the canvas methods, or without the method of the back end, the answer is no', () => {
    expect(canDrawPage(gpu({}, {}))).toBe(false);
    expect(canDrawPage(gpu({}))).toBe(false);
    expect(canDrawPage(gl({}))).toBe(false);
    expect(canDrawPage(gl({ texElementSubImage2D() {} }, { requestPaint() {} }))).toBe(false);
    expect(canDrawPage({ domElement: canvas, backend: {} } as unknown as Renderer)).toBe(false);
  });

  test('each back end asks for its own method', () => {
    expect(canDrawPage(gpu({ drawElementImageToTexture() {} }))).toBe(true);
    expect(canDrawPage(gl({ texElementSubImage2D() {} }))).toBe(true);
    expect(canDrawPage(gl({ drawElementImageToTexture() {} }))).toBe(false);
  });
});

describe('What the terminals say', () => {
  test('the next Zone, the bounties, the stock and who is on duty, in the words of the panels', () => {
    const sim = outpost(0);
    const [zone, bounties, stock, duty] = terminalFacts(sim);
    expect(zone).toEqual({ label: 'NEXT ZONE', lines: ['CORRODED', 'NOIR'], short: 'Z-01' });
    const open = (sim as { hubBounties?: HubBountiesState }).hubBounties?.bounties.length;
    expect(bounties?.label).toBe('BOUNTIES');
    expect(bounties?.lines[0]).toBe(`${open} OPEN`);
    const goods = sim.world.get(VendorStock);
    expect(stock?.lines).toEqual([`${goods?.merchant.length} ITEMS`, 'STIM READY']);
    expect(duty).toEqual({ label: 'ON DUTY', lines: ['HARGREAVE', 'SOLIS', 'KROLL'], short: '3' });
    destroySim(sim);
  });

  test('the stock monitor counts down the reusable stim even with an old stock balance', () => {
    const sim = outpost(0);
    try {
      const inventory = sim.world.get(Inventory);
      if (!inventory) throw new Error('Missing inventory');
      inventory.stims = 3;
      for (const [ticks, expected] of [
        [900, 'STIM 15S'],
        [1, 'STIM 1S'],
        [0, 'STIM READY'],
      ] as const) {
        inventory.stimCooldown = ticks;
        expect(terminalFacts(sim)[2]?.lines[1]).toBe(expected);
      }
    } finally {
      destroySim(sim);
    }
  });

  test('a finished bounty and a sold item change the text', () => {
    const sim = outpost(0);
    const before = JSON.stringify(terminalFacts(sim));
    expect(JSON.stringify(terminalFacts(sim))).toBe(before);
    const store = sim as unknown as { hubBounties: HubBountiesState };
    store.hubBounties = {
      ...store.hubBounties,
      bounties: store.hubBounties.bounties.map((b, i) => (i ? b : { ...b, status: 'completed' })),
    };
    sim.world.get(VendorStock)?.merchant.pop();
    const [, bounties, stock] = terminalFacts(sim);
    expect(bounties?.lines).toEqual([`${store.hubBounties.bounties.length - 1} OPEN`, '1 TO COLLECT']);
    expect(stock?.lines[0]).toBe(`${sim.world.get(VendorStock)?.merchant.length} ITEMS`);
    destroySim(sim);
  });

  test('no line is too long for a terminal, and every Outpost names a Zone from its own Sector on', () => {
    const expectedFirst = ['Z-01', 'Z-04', 'Z-07', 'Z-10', 'Z-13'];
    for (let depth = 0; depth < 5; depth++) {
      const sim = outpost(depth);
      const facts = terminalFacts(sim);
      expect(facts[0]?.short).toBe(expectedFirst[depth]);
      for (const { label, lines, short } of facts) {
        expect(label.length, label).toBeLessThanOrEqual(10);
        expect(lines.length).toBeLessThanOrEqual(3);
        for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(12);
        expect(short.length, short).toBeLessThanOrEqual(4);
      }
      destroySim(sim);
    }
  });
});

describe('Where the terminals stand', () => {
  test('every sign and every small monitor of an Outpost carries one screen, and a Zone has none', () => {
    const sim = outpost(0);
    const count = sim.level.lights.filter((l) => l.kind === 'sign' || l.kind === 'crt').length;
    const places = screenPlaces(sim.level);
    expect(places).toHaveLength(count);
    // Neighbours say different things.
    expect(new Set(places.map((p) => p.fact)).size).toBe(4);
    expect(screenPlaces({ ...sim.level, theme: 'tenement' })).toEqual([]);
    destroySim(sim);
  });
});
