/** Layout rules of the `ui-hud-polish-pass` change, measured on the real HUD and its real CSS. */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import { mountSaveWarning } from '../../src/game/hud/saveWarning';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { reportSaveWrite } from '../../src/game/storage/saveHealth';
import { SECTOR1_BOSS_ID, SECTOR1_BOSS_NAME } from '../../src/sim/ai/bossChoreography';
import { AILMENT_DEFS } from '../../src/sim/systems/ailments';
import {
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
} from '../../src/sim/systems/sectorClearance';
import { SURVIVAL_PASSIVE_IDS } from '../../src/sim/systems/survivalPassives';

const VIEWPORTS = [
  [1280, 720],
  [1920, 1080],
  [640, 360],
] as const;

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

const one = (sel: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const box = (sel: string) => one(sel).getBoundingClientRect();
const shown = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
const overlaps = (a: DOMRect, b: DOMRect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

const REGIONS = [
  '.currencies',
  '.streak',
  '.place',
  '.sector-clearance-hud',
  '.boss-hud',
  '.minimap-radar-wrap',
  '.minimap-coords',
  '.status-chips',
  '.barks',
  '.prompt',
  '.action-dock',
  '.save-warning',
];

/** Names every visible HUD region that leaves the viewport or overlaps another one. */
function regionProblems(): string[] {
  const out: string[] = [];
  const seen = REGIONS.map((sel) => [sel, host.querySelector(sel)] as const).filter(
    (r): r is readonly [string, Element] => r[1] !== null && shown(r[1]),
  );
  seen.forEach(([name, el], i) => {
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      out.push(`${name} leaves the viewport`);
    for (const [other, o] of seen.slice(i + 1))
      if (overlaps(r, o.getBoundingClientRect())) out.push(`${name} overlaps ${other}`);
  });
  return out;
}

type Clearance = NonNullable<HudState['sectorClearance']>;
const clearance = (over: Partial<Clearance> = {}): Clearance =>
  ({
    ...getSectorClearanceHudSnapshot(createSectorClearanceState({ initialHostiles: 480 })),
    clearancePct: 38,
    clearanceLabel: 'CLEARANCE 38%',
    remainingHostiles: 297,
    ...over,
  }) as Clearance;

const passives = (unlocked: number, stacks: number) =>
  ({
    unlocked: Object.fromEntries(SURVIVAL_PASSIVE_IDS.map((id, i) => [id, i < unlocked])),
    cooldowns: Object.fromEntries(SURVIVAL_PASSIVE_IDS.map((id) => [id, 0])),
    capacitorShield: 0,
    overShield: 0,
    carapaceStacks: stacks,
    evadePhaseSteps: 0,
    evadeDeflectReady: false,
    adrenalineActive: false,
  }) as unknown as HudState['passives'];

const burning = Object.fromEntries(
  Object.keys(AILMENT_DEFS).map((id) => [
    id,
    { active: true, buildup: 0, threshold: 100, stacks: 2, remainingSteps: 190, immunitySteps: 0 },
  ]),
) as unknown as HudState['ailments'];

const boss = {
  id: SECTOR1_BOSS_ID,
  name: SECTOR1_BOSS_NAME,
  active: true,
  defeated: false,
  hp: 1430,
  maxHp: 2400,
  phase: 2,
  status: 'phase_2',
  staggerGauge: 62,
  staggered: false,
  vulnerabilityMultiplier: 1,
  enraged: false,
  hazardZones: [],
} as unknown as HudState['boss'];

const barks = [
  {
    id: 1,
    speaker: 'DECK-LOG',
    line: 'A steel diagnostic chair turns a quarter rotation every sixty seconds.',
  },
];

const playing = (over: Partial<HudState> = {}): void =>
  store.setState({
    ...initialHudState(),
    settings: { ...initialHudState().settings, reducedMotion: true },
    flow: 'playing',
    scene: 'tenement',
    place: 'TENEMENT ROW',
    depth: 1,
    currencies: { scrip: 1240, tape: 36, redactions: 4 },
    ...over,
  });

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  // Entry animations move and scale regions; these rules are about the resting layout.
  store.setState({ settings: { ...initialHudState().settings, reducedMotion: true } });
  const intents: HudIntents = {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  hud = createHud(host, store, intents);
});
afterEach(async () => {
  hud.dispose();
  host.remove();
  await page.viewport(1280, 720);
});

describe('HUD regions', () => {
  test.each(VIEWPORTS)('busy combat has no overlapping region at %ix%i', async (w, h) => {
    await page.viewport(w, h);
    playing({
      ailments: burning,
      passives: passives(8, 3),
      streak: 23,
      barks,
      prompt: { station: 'merchant', text: 'Use CALIBRATION BENCH' } as unknown as HudState['prompt'],
      sectorClearance: clearance({
        stragglerPingsActive: true,
        floorDescent: {
          currentFloor: 2,
          totalFloors: 3,
          isFinalFloor: false,
          descentGateOpen: false,
          extractionGateOpen: false,
          sealedFloorsCount: 1,
          statusBanner: 'FLOOR 1 SEALED',
        },
      }),
    });
    expect(regionProblems()).toEqual([]);
  });

  test.each(VIEWPORTS)('the boss panel sits below the place name at %ix%i', async (w, h) => {
    await page.viewport(w, h);
    playing({ boss, sectorClearance: clearance({ bossState: 'boss_active' }) });
    expect(shown(one('.boss-hud'))).toBe(true);
    expect(box('.boss-hud').top).toBeGreaterThanOrEqual(box('.place').bottom);
    expect(regionProblems()).toEqual([]);
  });

  test.each(VIEWPORTS)('the save warning covers nothing in a boss fight at %ix%i', async (w, h) => {
    await page.viewport(w, h);
    const off = mountSaveWarning(host);
    try {
      playing({ boss, sectorClearance: clearance({ bossState: 'boss_active' }) });
      reportSaveWrite(false);
      reportSaveWrite(false);
      expect(shown(one('.save-warning'))).toBe(true);
      expect(regionProblems()).toEqual([]);
      const shots = import.meta.env.VITE_SHOTS;
      if (shots) await page.screenshot({ path: `${shots}/warning-boss-${w}.png` });
    } finally {
      off();
      reportSaveWrite(true);
    }
  });

  test('a plain clearance panel is at most 56 px high', async () => {
    await page.viewport(1280, 720);
    playing({ sectorClearance: clearance() });
    expect(box('.sector-clearance-hud').height).toBeGreaterThan(20);
    expect(box('.sector-clearance-hud').height).toBeLessThanOrEqual(56);
  });

  test('subtitles stay beside an open station panel and the minimap makes way', async () => {
    await page.viewport(1280, 720);
    playing({ openStation: 'merchant', barks });
    expect(shown(one('.dlg-station'))).toBe(true);
    expect(shown(one('.barks'))).toBe(true);
    expect(overlaps(box('.barks'), box('.dlg-station'))).toBe(false);
    expect(shown(one('.minimap-radar-wrap'))).toBe(false);
  });
});

describe('Conversation', () => {
  test.each(VIEWPORTS)('subtitles never cover the dialogue at %ix%i', async (w, h) => {
    await page.viewport(w, h);
    const line = 'Caustic condensate down there eats untreated rubber seals inside twenty minutes.';
    playing({
      scene: 'hub',
      barks: [1, 2, 3, 4].map((id) => ({ id, speaker: 'MERCHANT', line })),
      prompt: { station: 'merchant', text: 'Talk to QUARTERMASTER-09' } as unknown as HudState['prompt'],
      conversation: {
        lines: [1, 2, 3, 4].map(() => ({ speaker: 'Pell Hargreave', line })),
        choices: ['Ask', 'Trade', 'Acknowledge'].map((text, index) => ({ index, text })),
      } as unknown as HudState['conversation'],
    });
    expect(shown(one('[data-testid="story-dialog"]'))).toBe(true);
    // The close button and speaker stay on screen in the smallest window too.
    expect(box('[data-testid="story-dialog"]').top).toBeGreaterThanOrEqual(0);
    if (!shown(one('.barks'))) return; // small windows: the dialogue itself carries the lines
    expect(overlaps(box('.barks'), box('[data-testid="story-dialog"]'))).toBe(false);
    expect(regionProblems()).toEqual([]);
  });

  test('subtitles stay visible at 1280x720', () => {
    playing({
      scene: 'hub',
      barks,
      conversation: { lines: barks, choices: [] } as unknown as HudState['conversation'],
    });
    expect(shown(one('.barks'))).toBe(true);
  });
});

describe('Menu backdrop', () => {
  test('dims the world but never the action dock', () => {
    playing();
    hud.toggleInventory(true);
    const scrim = one('.dlg-backdrop');
    expect(shown(scrim)).toBe(true);
    // The scrim ignores clicks; let it take part in hit testing to learn what is painted above it.
    scrim.style.pointerEvents = 'auto';
    const r = box('.action-dock');
    const stack = document.elementsFromPoint(r.left + r.width / 2, r.bottom - 3);
    const dockAt = stack.findIndex((el) => el.closest('.action-dock') !== null);
    expect(dockAt).toBeGreaterThanOrEqual(0);
    expect(dockAt).toBeLessThan(stack.indexOf(scrim));
  });
});

describe('Status chips', () => {
  test('take no space when there is nothing to report', () => {
    playing();
    const drawn = [...host.querySelectorAll('.status-chip')].filter(shown);
    expect(drawn.map((el) => el.getAttribute('data-testid'))).toEqual([]);
  });

  test('an idle passive is quiet while an active one is boxed', () => {
    playing({ passives: passives(2, 3) });
    const idle = getComputedStyle(one('[data-testid="passive-chip-emergency_capacitor"]'));
    const active = getComputedStyle(one('[data-testid="passive-chip-reactive_carapace"]'));
    expect(idle.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    expect(active.borderTopColor).toBe('rgb(255, 179, 71)');
    expect([...host.querySelectorAll('.status-chip')].filter(shown)).toHaveLength(2);
  });
});

describe('Buttons', () => {
  test('a small button is smaller than a normal one', () => {
    playing();
    const mk = (cls: string) => {
      const b = document.createElement('button');
      b.className = cls;
      b.textContent = 'BUY';
      one('.hud').append(b);
      return b;
    };
    const normal = mk('btn');
    const small = mk('btn btn-small');
    expect(small.offsetHeight).toBeLessThan(normal.offsetHeight);
    expect(Number.parseFloat(getComputedStyle(small).paddingLeft)).toBeLessThan(
      Number.parseFloat(getComputedStyle(normal).paddingLeft),
    );
    expect(Number.parseFloat(getComputedStyle(small).fontSize)).toBeGreaterThanOrEqual(12);
  });

  test('keyboard focus shows an outline and keeps the resting background', () => {
    store.setState({ flow: 'paused' });
    const btn = one('[data-testid="pause-settings"]');
    btn.style.transition = 'none';
    btn.blur();
    const resting = getComputedStyle(btn).backgroundColor;
    btn.focus({ focusVisible: true } as FocusOptions);
    expect(btn.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(btn).outlineStyle).toBe('solid');
    expect(getComputedStyle(btn).backgroundColor).toBe(resting);
  });
});

describe('Title screen', () => {
  const scroller = (el: HTMLElement): HTMLElement | null => {
    for (let p = el.parentElement; p; p = p.parentElement)
      if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
    return null;
  };

  test('start, deploy and settings can be scrolled fully into view at 640x360', async () => {
    await page.viewport(640, 360);
    store.setState({ flow: 'title' });
    for (const id of ['title-start', 'title-deploy', 'title-settings']) {
      const btn = one(`[data-testid="${id}"]`);
      btn.scrollIntoView({ block: 'nearest' });
      const r = btn.getBoundingClientRect();
      const frame = (scroller(btn) ?? one('.dlg-title-screen')).getBoundingClientRect();
      expect(r.top, id).toBeGreaterThanOrEqual(Math.max(0, frame.top) - 1);
      expect(r.bottom, id).toBeLessThanOrEqual(Math.min(innerHeight, frame.bottom) + 1);
    }
  });

  test('all content fits without scrolling at 1280x720, at 12 px or more, without a live blur', async () => {
    await page.viewport(1280, 720);
    store.setState({ flow: 'title' });
    const dlg = one('.dlg-title-screen');
    const footer = one('.title-footer').getBoundingClientRect();
    expect(footer.bottom).toBeLessThanOrEqual(dlg.getBoundingClientRect().bottom);
    for (const el of [dlg, one('.dlg-title-screen .dlg-body')])
      expect(el.scrollHeight - el.clientHeight).toBeLessThanOrEqual(1);
    for (const el of dlg.querySelectorAll('*'))
      expect(Number.parseFloat(getComputedStyle(el).fontSize)).toBeGreaterThanOrEqual(12);
    expect(getComputedStyle(dlg).backdropFilter).toBe('none');
  });
});
