/** Layout rules of the `ui-hud-polish-pass` change, measured on the real HUD and its real CSS. */

import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud, initialHudState } from '../../src/game/hud';
import { type BossHudState, UNNAMED_BOSS_ID, UNNAMED_BOSS_NAME } from '../../src/game/hud/bossHudState';
import { tierPips, tierShape } from '../../src/game/hud/icons';
import type { HudIntents, HudState, Settings } from '../../src/game/hud/state';
import { AILMENT_DEFS } from '../../src/sim/systems/ailments';
import {
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
} from '../../src/sim/systems/sectorClearance';
import { SURVIVAL_PASSIVE_IDS } from '../../src/sim/systems/survivalPassives';

import { smallText } from '../shared/smallText';

const VIEWPORTS = [
  [1280, 720],
  [1920, 1080],
  [960, 540],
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
  '.dbg-trigger',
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

const boss: BossHudState = {
  id: UNNAMED_BOSS_ID,
  name: UNNAMED_BOSS_NAME,
  level: 7,
  active: true,
  defeated: false,
  hp: 1430,
  maxHp: 2400,
  phase: 2,
  status: 'active',
  staggerGauge: 62,
  staggered: false,
  enraged: false,
};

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

test('compact menus keep visible text at 12 CSS pixels even at minimum text size', async () => {
  await page.viewport(640, 360);
  playing({
    settings: { ...initialHudState().settings, reducedMotion: true, hudScale: 0.85, textScale: 0.85 },
  });
  await expect.poll(() => one('.hud').style.getPropertyValue('--hud-scale')).toBe('0.7');
  const readable = async (id: string) => {
    await expect.poll(() => host.querySelector(`[data-testid="${id}"]`)?.checkVisibility()).toBe(true);
    expect(smallText(), id).toEqual([]);
  };
  store.setState({ flow: 'paused' });
  await readable('pause-settings');
  one('[data-testid=pause-settings]').click();
  await readable('options-tab-controls');
  one('[data-testid=options-tab-controls]').click();
  await readable('bind-stim');
  one('[data-testid=settings-close]').click();
  store.setState({ flow: 'playing', openStation: 'merchant' });
  await readable('station-greeting');
  store.setState({ flow: 'title', openStation: null });
  await readable('title-roster');
});

describe('HUD regions', () => {
  test.each(VIEWPORTS)('busy combat has no overlapping region at %ix%i', async (w, h) => {
    await page.viewport(w, h);
    await expect.poll(() => one('.hud').dataset.hud).toBe(w === 640 ? 'compact' : 'full');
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
    await expect.poll(() => one('.hud').dataset.hud).toBe(w === 640 ? 'compact' : 'full');
    playing({ boss, sectorClearance: clearance({ bossState: 'boss_active' }) });
    expect(shown(one('.boss-hud'))).toBe(true);
    expect(box('.boss-hud').top).toBeGreaterThanOrEqual(box('.place').bottom);
    expect(regionProblems()).toEqual([]);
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
  test.each(VIEWPORTS)('Conversation with subtitles: no box over the panel at %ix%i', async (w, h) => {
    await page.viewport(w, h);
    await expect.poll(() => one('.hud').dataset.hud).toBe(w === 640 ? 'compact' : 'full');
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
    expect(host.querySelectorAll('.bark')).toHaveLength(0);
    if (w < 700) return; // the panel covers the regions behind it here
    expect(regionProblems()).toEqual([]);
  });

  test('Told once: lines of the panel never come back, other waiting lines go on after it closes', () => {
    const rows = () => [...host.querySelectorAll('.bark-line')].map((r) => r.textContent);
    const [inPanel, other] = [
      { id: 901, speaker: 'MERCHANT', line: 'Keep the seals dry.' },
      { id: 902, speaker: 'MERCHANT', line: 'Bay four is open.' },
    ];
    playing({ scene: 'hub', barks: [inPanel, other], conversation: null });
    expect(rows()).toEqual([inPanel.line, other.line]);
    store.setState({ conversation: { lines: [inPanel], choices: [] } });
    expect(rows()).toEqual([]);
    store.setState({ conversation: null });
    expect(rows()).toEqual([other.line]);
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

  test('backups, settings and credits can be scrolled fully into view at 640x360', async () => {
    await page.viewport(640, 360);
    store.setState({ flow: 'title' });
    await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
    for (const id of ['roster-backups', 'title-settings', 'title-credits']) {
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
    await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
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

test('summoning a boss replaces the clearance gauge with HP and stagger', () => {
  playing({ sectorClearance: clearance() });
  expect(shown(one('.sector-clearance-hud'))).toBe(true);
  expect(shown(one('.boss-hud'))).toBe(false);
  playing({ boss, sectorClearance: clearance({ bossState: 'boss_active' }) });
  expect(shown(one('.sector-clearance-hud'))).toBe(false);
  expect(shown(one('.boss-hud'))).toBe(true);
  expect(one('[data-testid=boss-hud-hp-value]').textContent).toBe('1430 / 2400');
  expect(one('[data-testid=boss-hud-stagger-value]').textContent).toMatch(/^62 \/ /);
});

test('the open exit is announced once the boss has fallen, and not before', () => {
  const badge = () => one('.sector-clearance-hud [data-testid=sector-clearance-exit-badge]');
  playing({ sectorClearance: clearance({ exitGateUnlocked: false }) });
  expect(shown(badge())).toBe(false);
  playing({ boss, sectorClearance: clearance({ bossState: 'boss_active', exitGateUnlocked: false }) });
  expect(shown(badge())).toBe(false);
  playing({
    boss: null,
    sectorClearance: clearance({
      bossState: 'defeated',
      hudMode: 'exit_unlocked',
      exitGateUnlocked: true,
    }),
  });
  expect(shown(one('.boss-hud'))).toBe(false);
  expect(shown(badge())).toBe(true);
});

test('quality defaults to ultra and exposes all six choices in order', async () => {
  store.setState({ flow: 'title' });
  await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
  one('[data-testid=title-settings]').click();
  const select = one('#set-quality') as HTMLSelectElement;
  expect(select.value).toBe('ultra');
  expect([...select.options].map((o) => o.value)).toEqual(['ultra', 'high', 'mid', 'low', 'minimal', 'auto']);
});

test('a new quality offers a reload, and going back takes the offer away', async () => {
  store.setState({ flow: 'title' });
  await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
  one('[data-testid=title-settings]').click();
  const offer = one('[data-testid=quality-reload]');
  expect(shown(offer)).toBe(false);
  const pick = (quality: Settings['quality']) =>
    store.setState({ settings: { ...store.getState().settings, quality } });
  pick('low');
  expect(shown(offer)).toBe(true);
  expect(shown(one('[data-testid=quality-reload-button]'))).toBe(true);
  pick('ultra');
  expect(shown(offer)).toBe(false);
});

test('reduced motion stops label jitter immediately at high and mid decay', () => {
  playing({ decay: 0.9, settings: { ...initialHudState().settings, reducedMotion: false } });
  const label = one('[data-testid=hud-hp] .bar-label');
  expect(getComputedStyle(label).animationName).toContain('label-jitter');
  store.setState({ settings: { ...store.getState().settings, reducedMotion: true } });
  expect(one('.hud').classList.contains('reduced-motion')).toBe(true);
  for (const decay of [0.9, 0.7]) {
    store.setState({ decay });
    expect(getComputedStyle(label).animationName).not.toContain('label-jitter');
    expect(label.classList.contains('jitter')).toBe(false);
  }
});

test.each([
  [640, 360, 1, 0.8],
  [1280, 720, 1, 1],
  [1920, 1080, 1, 1.3],
  [2560, 1440, 1, 1.5],
  [3840, 2160, 1, 1.9],
  [1280, 720, 0.85, 0.85],
  [1280, 720, 1.3, 1.3],
] as const)(
  'busy HUD with six-digit balances and 99 stims fits %ix%i at text size %f',
  async (w, h, textScale, scale) => {
    await page.viewport(w, h);
    await expect.poll(() => one('.hud').dataset.hud).toBe(w === 640 ? 'compact' : 'full');
    playing({
      settings: { ...initialHudState().settings, reducedMotion: true, hudScale: textScale, textScale },
      currencies: { scrip: 999999, tape: 888888, redactions: 777777 },
      stims: 99,
      streak: 99,
      place: 'CORRODED NOIR',
      sectorClearance: clearance(),
      equipped: {
        ...initialHudState().equipped,
        weapon: {
          id: 123,
          kind: 'weapon',
          base: 'rebar_halberd',
          name: 'Boom-Pole Sonic Cannon',
          tier: 3,
          level: 5,
          weaponClass: 'halberd',
          stats: { damage: 12 },
          affixes: [],
          effects: [],
          sockets: null,
          calibration: 0,
          flavor: '',
          value: 20,
        },
      },
    });
    await expect.poll(() => one('.hud').style.getPropertyValue('--hud-scale')).toBe(String(scale));
    await document.fonts.ready;
    if (one('.hud').dataset.hud === 'compact') {
      const label = one('.ad-weapon-short');
      expect(shown(label)).toBe(true);
      expect(label.textContent).toBe('Boom-Pole…');
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      expect(shown(one('.place-depth'))).toBe(false);
    }
    expect(smallText()).toEqual([]);
    const shots: string | undefined = import.meta.env.VITE_SHOTS;
    if (w === 3840) {
      expect.soft(box('.action-dock').height).toBeGreaterThanOrEqual(112);
      expect.soft(box('.ad-lv').height).toBeGreaterThanOrEqual(20);
      expect.soft(box('.ad-skill').width).toBeGreaterThanOrEqual(130);
    }
    if (shots && textScale === 1) await page.screenshot({ path: `${shots}/hud-${w}.png` });
    const regions = [...host.querySelectorAll<HTMLElement>('[data-hud-region]')];
    expect(regions.map((el) => el.dataset.hudRegion).sort()).toEqual([
      'bars',
      'currencies',
      'hotbar',
      'meters',
      'minimap',
      'place',
      'stims',
      'streak',
    ]);
    for (const [i, el] of regions.entries()) {
      if (!shown(el)) continue;
      const rect = el.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(w);
      expect(rect.bottom).toBeLessThanOrEqual(h);
      for (const other of regions.slice(i + 1).filter(shown)) {
        expect(
          overlaps(rect, other.getBoundingClientRect()),
          `${el.dataset.hudRegion} and ${other.dataset.hudRegion}`,
        ).toBe(false);
      }
    }
    expect(one('[data-testid=hud-stims]').textContent).toContain('99');
    expect(regionProblems()).toEqual([]);
    expect(overlaps(box('.place'), box('.currencies'))).toBe(false);
    expect(host.querySelectorAll('.ad-skill')).toHaveLength(4);
    for (const slot of host.querySelectorAll('.ad-skill')) {
      for (const other of ['.ad-meters', '[data-testid=hud-stims]'])
        expect(overlaps(slot.getBoundingClientRect(), box(other))).toBe(false);
    }
  },
);

test('active ailments and all six item tiers retain distinct shapes without colour', () => {
  host.style.filter = 'grayscale(1)';
  playing({ ailments: burning });
  const chips = [...host.querySelectorAll('[data-testid=status-ailments] .status-chip-glyph')].filter(shown);
  expect(chips).toHaveLength(3);
  expect(new Set(chips.map((chip) => chip.textContent)).size).toBe(3);
  const paths = new Set<string>();
  for (const tier of [1, 2, 3, 4, 5, 6] as const) {
    const icon = tierShape(tier, '#ffffff');
    host.append(icon);
    expect(shown(icon)).toBe(true);
    const path = icon.querySelector('path');
    expect(path?.getTotalLength()).toBeGreaterThan(0);
    paths.add(path?.getAttribute('d') ?? '');
    expect(tierPips(tier).split('●').length - 1).toBe(tier);
  }
  expect(paths.size).toBe(6);
});

test('compact action glyphs keep the label and signal empty stims and dodge recovery', async () => {
  await page.viewport(640, 360);
  playing({ stims: 0, energy: 100, dodgeCooling: true });
  await expect.poll(() => one('.hud').dataset.hud).toBe('compact');
  for (const name of ['attack', 'dodge', 'stim', 'gear']) {
    const slot = one(`[data-action-glyph="${name}"]`);
    expect(shown(one(`[data-icon="slot:${name}"]`))).toBe(true);
    expect(slot.querySelector('.ad-label')?.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    expect(slot.scrollWidth).toBeLessThanOrEqual(slot.clientWidth);
  }
  const stim = one('[data-testid=hud-stims]');
  expect(stim.classList.contains('hb-dim')).toBe(true);
  await expect.element(page.elementLocator(stim)).toHaveAccessibleName(/STIM/);
  const marker = (action: string, state: string) =>
    one(`[data-action-glyph="${action}"] [data-icon="state:${state}"]`);
  expect(shown(marker('stim', 'empty'))).toBe(true);
  expect(shown(marker('dodge', 'cooling'))).toBe(true);
  store.setState({ stims: 1, dodgeCooling: false });
  expect(shown(marker('stim', 'ready'))).toBe(true);
  expect(shown(marker('dodge', 'ready'))).toBe(true);
  expect(shown(marker('dodge', 'cooling'))).toBe(false);
  const observer = new MutationObserver(() => {});
  observer.observe(stim, { subtree: true, attributes: true, childList: true });
  for (let i = 0; i < 60; i++) store.setState({ hp: 90 - i });
  expect(observer.takeRecords()).toEqual([]);
  observer.disconnect();
});

test.each([
  [640, 360],
  [1280, 720],
  [3840, 2160],
])('guided crew label clears DBG, money, place, radar and dock at %ix%i', async (w, h) => {
  await page.viewport(w, h);
  await document.fonts.ready;
  for (const [x, y, direction] of [
    [-50, 100, '↖'],
    [w + 25, 100, '↗'],
    [w / 2, 80, '↑'],
    [w / 2, h - 4, '↓'],
  ] as const) {
    playing({
      scene: 'hub',
      depth: 0,
      place: 'OUTPOST-04 // PROJECTION SANCTUARY',
      hubLabels: [
        { kind: null, name: 'Ambient', x, y },
        {
          kind: 'supervisor',
          name: 'Vesper Kroll',
          speaker: true,
          x,
          y,
          beamY: y + 42,
          direction,
          beamAngle: 0,
        },
      ],
    });
    const shots = import.meta.env.VITE_GUIDE_SHOTS;
    if (shots && direction === '↖' && w === 1280) await page.screenshot({ path: `${shots}/guide-hud.png` });
    const label = box('.hub-nameplate[data-guided]');
    expect(label.bottom).toBeLessThanOrEqual(h);
    for (const other of [
      '.currencies',
      '.dbg-trigger',
      '.place',
      '.minimap',
      '.action-dock',
      '.hub-nameplate:not([data-guided])',
    ]) {
      if (shown(one(other))) expect.soft(overlaps(label, box(other)), `${direction} ${other}`).toBe(false);
    }
  }
});

test('the live dock shows cooldown, charges, energy and the granting gear on hover and focus', async () => {
  await page.viewport(640, 360);
  const skills = {
    energy: 1,
    equipped: { weapon: { id: 41, name: 'Factory Baton', sockets: { lens: { id: 42, name: 'Blue Lens' } } } },
    slots: [
      { skillId: 'arc_discharge', sourceItemId: 41, cooldownSteps: 90, cooldownPct: 0.5 },
      { skillId: 'cryo_vent', sourceItemId: 42, charges: 2, maxCharges: 3 },
      { skillId: 'rebar_sweep', energyCost: 24 },
      null,
    ],
  } as const;
  const before = structuredClone(skills);
  playing({ skills });
  const first = one('[data-testid=skill-slot-0]');
  const second = one('[data-testid=skill-slot-1]');
  expect(one('[data-testid=skill-slot-0] .ad-skill-sweep').style.getPropertyValue('--cd-deg')).toBe('180deg');
  expect(one('[data-testid=skill-slot-1] .ad-skill-charges').textContent).toBe('2');
  expect(one('[data-testid=skill-slot-2]').classList.contains('ad-insufficient')).toBe(true);
  first.focus();
  const tip = () => [...host.querySelectorAll<HTMLElement>('[role=tooltip]')].filter(shown);
  expect(tip().map((el) => el.textContent)).toEqual([expect.stringContaining('Factory Baton')]);
  expect(first.getAttribute('aria-description')).toContain('Factory Baton');
  first.blur();
  await page.getByTestId('skill-slot-1').hover();
  expect(tip().map((el) => el.textContent)).toEqual([expect.stringContaining('Blue Lens')]);
  expect(second.getAttribute('aria-description')).toContain('Blue Lens');
  expect(tip()[0]?.getBoundingClientRect().bottom).toBeLessThanOrEqual(box('.action-dock').top);
  const shots = import.meta.env.VITE_SKILL_SHOTS;
  if (shots) await page.screenshot({ path: `${shots}/skill-tooltip.png` });
  expect(skills).toEqual(before);
  playing({
    skills: {
      slots: [
        { skillId: 'arc_discharge', charges: 99, maxCharges: 3, cooldownSteps: NaN, energyCost: Infinity },
      ],
    },
  });
  expect(one('[data-testid=skill-slot-0] .ad-skill-charges').textContent).toBe('3');
  expect(first.getAttribute('data-on-cooldown')).toBe('false');
  expect(first.getAttribute('aria-description')).not.toMatch(/Infinity|NaN|Factory Baton/);
  expect(second.getAttribute('data-empty')).toBe('true');
  expect(second.getAttribute('aria-description')).toBeNull();
});
