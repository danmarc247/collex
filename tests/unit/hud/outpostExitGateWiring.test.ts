import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createHubInteractionRouter,
  type HubInteractionRouterDeps,
} from '../../../src/game/game/hubInteractionRouter';
import { createConversation, formatSpeakerDisplayName } from '../../../src/game/hud/conversation';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import { CHAPTERS, resolveGreetingKnot } from '../../../src/game/story/table';
import { createSim, destroySim } from '../../../src/sim/create';
import { applySave, sectorProgressToSave, toSave } from '../../../src/sim/save';
import { getSector1Progress } from '../../../src/sim/systems/flow';
import { ensureSector1State } from '../../../src/sim/systems/flowState';
import {
  canTravelToHub,
  createSectorProgressState,
  markZoneCleared,
  OUTPOST_2_HUB_ID,
  type Sector1ZoneId,
} from '../../../src/sim/systems/sectorProgress';
import type { Sim } from '../../../src/sim/world/sim';

class StubElement {
  tagName: string;
  className = '';
  hidden = false;
  tabIndex = -1;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private nodes: (StubElement | string)[] = [];
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };
  private listeners = new Map<string, ((e: unknown) => void)[]>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get textContent(): string {
    return this.nodes.map((n) => (typeof n === 'string' ? n : n.textContent)).join('');
  }

  set textContent(value: string) {
    this.children = [];
    this.nodes = [String(value ?? '')];
  }

  setAttribute(name: string, value: string): void {
    const val = String(value);
    this.attrs.set(name, val);
    if (name === 'class') this.className = val;
    if (name === 'hidden') this.hidden = true;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.nodes.push(node);
      } else {
        node.parentElement = this;
        this.children.push(node);
        this.nodes.push(node);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    this.children = [];
    this.nodes = [];
    this.append(...nodes);
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((entry) => entry !== fn),
    );
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    return this.children.some((c) => c.contains(target));
  }

  focus(): void {}

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (matches(child, selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function matches(el: StubElement, selector: string): boolean {
  if (selector.startsWith('.')) {
    return el.className.split(/\s+/).includes(selector.slice(1));
  }
  const attr = selector.match(/^\[([^=\]]+)=["']?([^"'\]]+)["']?\]$/);
  if (attr) {
    return el.getAttribute(attr[1] ?? '') === (attr[2] ?? '');
  }
  return el.tagName === selector.toUpperCase();
}

function installMinimalDom() {
  const win = Object.assign(new EventTarget(), {
    location: { search: '?test=1' },
    matchMedia: () => ({ matches: false }),
  });
  const doc = {
    activeElement: null as unknown,
    body: new StubElement('body'),
    createElement: (tag: string) => new StubElement(tag),
  };
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', StubElement);
  return { win, doc };
}

function makeHudStub(): HubInteractionRouterDeps['hud'] {
  return {
    toggleCalibrationBench: vi.fn(),
    updateCalibrationBench: vi.fn(),
    setOutpostPanelCallbacks: vi.fn(),
    capturesInput: () => false,
    toggleStash: vi.fn(),
    toggleBounties: vi.fn(),
    toggleTelemetryWall: vi.fn(),
    updateStash: vi.fn(),
    updateBounties: vi.fn(),
    updateTelemetryWall: vi.fn(),
  };
}

function seedClearedSector1Zones(sim: Sim, zones: readonly Sector1ZoneId[]): void {
  let progress = createSectorProgressState();
  let tick = 100;
  for (const zoneId of zones) {
    progress = markZoneCleared(progress, zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick,
    }).state;
    tick += 100;
  }
  const save = toSave(sim);
  applySave(sim, {
    ...save,
    sectorProgress: sectorProgressToSave(progress),
  });
}

const activeSims: Sim[] = [];
function createTrackedSim(opts: Parameters<typeof createSim>[0]): Sim {
  const sim = createSim(opts);
  activeSims.push(sim);
  return sim;
}

afterEach(() => {
  while (activeSims.length > 0) {
    const sim = activeSims.pop();
    if (sim) destroySim(sim);
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Outpost II exit gate wiring & Sector 1 hub story fixes', () => {
  test('completing Kroll exit beats via hubInteractionRouter authorizes transit, signs telemetry seal, and unlocks Outpost II', () => {
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    seedClearedSector1Zones(sim, ['corroded_noir', 'subdeck_media', 'cyanotype_vault']);

    expect(canTravelToHub(getSector1Progress(sim), OUTPOST_2_HUB_ID).allowed).toBe(false);
    expect(getSector1Progress(sim).outpost2GateState).toBe('awaiting_exit_lore');

    const seenBeatIds = new Set<string>([
      'supervisor_sector01_briefing',
      'supervisor_post_corroded_noir',
      'supervisor_post_subdeck_media',
    ]);
    const greetCalls: { station: string; inkKnot?: string }[] = [];
    const onPersist = vi.fn();

    const router = createHubInteractionRouter({
      sim,
      hud: makeHudStub(),
      openStationPanel: vi.fn(),
      seenBeatIds,
      greetOperator: (station, inkKnot) => greetCalls.push({ station, inkKnot }),
      hasActiveConversation: () => false,
      onPersist,
    });

    // First interaction triggers supervisor_outpost2_authorization -> authorizes Kroll transit
    router.openHubStation('supervisor', false);
    expect(greetCalls[0]).toEqual({ station: 'supervisor', inkKnot: 'hub_kroll_all_zones_clear' });
    expect(seenBeatIds.has('supervisor_outpost2_authorization')).toBe(true);
    expect(getSector1Progress(sim).krollTransitAuthorized).toBe(true);
    expect(getSector1Progress(sim).telemetrySealSigned).toBe(false);
    expect(canTravelToHub(getSector1Progress(sim), OUTPOST_2_HUB_ID).allowed).toBe(false);

    // Second interaction triggers supervisor_outpost2_telemetry_seal -> signs seal & unlocks Outpost II
    router.openHubStation('supervisor', false);
    expect(greetCalls[1]).toEqual({ station: 'supervisor', inkKnot: 'hub_outpost2_telemetry_seal' });
    expect(seenBeatIds.has('supervisor_outpost2_telemetry_seal')).toBe(true);
    expect(getSector1Progress(sim).krollTransitAuthorized).toBe(true);
    expect(getSector1Progress(sim).telemetrySealSigned).toBe(true);
    expect(getSector1Progress(sim).outpost2GateState).toBe('authorized_open');
    expect(canTravelToHub(getSector1Progress(sim), OUTPOST_2_HUB_ID).allowed).toBe(true);
    expect(ensureSector1State(sim).unlockedLoreIds).toContain('log-sector-07');
    expect(onPersist).toHaveBeenCalled();
  });

  test('syncClearedZonesFromRun reads actual cleared zones from getSector1Progress(sim).zones', () => {
    const sim = createTrackedSim({ seed: 13, scene: 'hub' });
    // Clear subdeck_media specifically while Run.sectorsCleared remains 0
    seedClearedSector1Zones(sim, ['subdeck_media']);

    const clearedZones = new Set<string>();
    const seenBeatIds = new Set<string>(['merchant_arrival']);
    const greetCalls: { station: string; inkKnot?: string }[] = [];

    const router = createHubInteractionRouter({
      sim,
      hud: makeHudStub(),
      openStationPanel: vi.fn(),
      seenBeatIds,
      clearedZones,
      greetOperator: (station, inkKnot) => greetCalls.push({ station, inkKnot }),
      hasActiveConversation: () => false,
    });

    router.openHubStation('merchant', false);
    expect(clearedZones.has('subdeck_media')).toBe(true);
    expect(clearedZones.has('corroded_noir')).toBe(false);
    expect(greetCalls).toEqual([{ station: 'merchant', inkKnot: 'hub_pell_subdeck_clear' }]);
  });

  test('conversation.ts renders diegetic operator display names and omits raw STAGE/GAFFER jargon', () => {
    installMinimalDom();
    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
      chooseStory: vi.fn(),
    };
    const part = createConversation(createUi(intents), intents);
    const root = part.el as unknown as StubElement;

    const baseState: HudState = {
      flow: 'playing',
      scene: 'hub',
      depth: 0,
      hp: 100,
      maxHp: 100,
      xp: 0,
      xpNext: 100,
      level: 1,
      stims: 1,
      maxStims: 3,
      currencies: { scrip: 0, tokens: 0, salvage: 0 },
      stats: { power: 10, defense: 5, speed: 5, crit: 5, luck: 5 },
      skills: [],
      items: [],
      equipped: {},
      vendor: [],
      openStation: null,
      inventoryOpen: false,
      controls: 'kb',
      settings: {
        masterVolume: 1,
        sfxVolume: 1,
        musicVolume: 1,
        reducedMotion: true,
        quality: 'high',
        screenshake: true,
        subtitles: true,
        language: 'en',
      },
      barks: [],
      conversation: {
        lines: [
          { speaker: 'solis', line: 'Optical collimator locked.' },
          { speaker: 'kroll', line: 'Transit manifest signed.' },
          { speaker: 'merchant', line: 'Requisition rail clear.' },
          { speaker: 'stage', line: 'A relay clicks inside the bulkhead.' },
        ],
        choices: [{ index: 0, text: 'Acknowledge.' }],
      },
      markers: [],
      decay: 0,
      prompt: null,
    } as unknown as HudState;

    try {
      part.update(baseState);
      // Header skips trailing `stage` narrator line and shows last speaking operator diegetically
      expect(root.querySelector('[data-testid=story-speaker]')?.textContent).toBe(
        'OUTPOST-04 // PELL HARGREAVE',
      );

      const lines = root.querySelectorAll('.story-line');
      expect(lines).toHaveLength(4);
      expect(lines[0]?.textContent).toBe('DR. MAREN SOLIS: Optical collimator locked.');
      expect(lines[1]?.textContent).toBe('VESPER KROLL: Transit manifest signed.');
      expect(lines[2]?.textContent).toBe('PELL HARGREAVE: Requisition rail clear.');
      expect(lines[3]?.textContent).toBe('A relay clicks inside the bulkhead.');
      expect(lines[3]?.className).toContain('story-line--narrator');
      expect(root.textContent).not.toContain('STAGE:');

      expect(formatSpeakerDisplayName('gaffer')).toBe('MARGUERITE OKONKWO-BELL');
      expect(formatSpeakerDisplayName('solis')).toBe('DR. MAREN SOLIS');
      expect(formatSpeakerDisplayName('supervisor')).toBe('PHILIPPA MARROW');
      expect(formatSpeakerDisplayName('kroll')).toBe('VESPER KROLL');
      expect(formatSpeakerDisplayName('merchant')).toBe('PELL HARGREAVE');
      expect(formatSpeakerDisplayName('pell')).toBe('PELL HARGREAVE');
      expect(formatSpeakerDisplayName('stage')).toBeNull();
    } finally {
      part.dispose?.();
    }
  });

  test('table.ts maps Outpost-04 greetings to greet_solis/greet_kroll, preserves Outpost II greetings, and cleans film title', () => {
    expect(resolveGreetingKnot('gaffer', 0)).toBe('greet_solis');
    expect(resolveGreetingKnot('supervisor', 0)).toBe('greet_kroll');
    expect(resolveGreetingKnot('merchant', 0)).toBe('greet_merchant');

    // Outpost II (`hubDepth === 1`) maps to `greet_foundry_*`, and Outpost III (`hubDepth === 2`) to `greet_gallery_*`
    expect(resolveGreetingKnot('gaffer', 1)).toBe('greet_foundry_gaffer');
    expect(resolveGreetingKnot('supervisor', 1)).toBe('greet_foundry_supervisor');
    expect(resolveGreetingKnot('merchant', 1)).toBe('greet_foundry_merchant');
    expect(resolveGreetingKnot('gaffer', 2)).toBe('greet_gallery_gaffer');
    expect(resolveGreetingKnot('supervisor', 2)).toBe('greet_gallery_supervisor');
    expect(resolveGreetingKnot('exit', 0)).toBeNull();

    expect(CHAPTERS[0]?.title).toBe('Cycle Forty-One');
  });
});
