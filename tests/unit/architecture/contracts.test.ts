import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  type FeedbackCue,
  type FeedbackOptions,
  type FloatTextEntry,
  type FrameInfo,
  type HudActionIntent,
  type HudCurrenciesView,
  type HudPromptView,
  type HudReadonlySnapshot,
  type HudVitalsView,
  isFeedbackCue,
  isFeedbackOptions,
  isFloatTextEntry,
  isFrameInfo,
  isHudActionIntent,
  isHudCurrenciesView,
  isHudPromptView,
  isHudReadonlySnapshot,
  isHudVitalsView,
  isLootLabelEntry,
  isNarratorContract,
  isStoryDialogSnapshot,
  isViewLifecycleContract,
  type LootLabelEntry,
  type NarratorContract,
  type StoryDialogSnapshot,
  type ViewLifecycleContract,
} from '../../../src/game/contracts';

const ROOT = resolve(import.meta.dirname, '../../..');
const CONTRACTS_PATH = join(ROOT, 'src/game/contracts/index.ts');

function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre: string) => pre);
}

describe('src/game/contracts/index.ts boundary invariants', () => {
  const raw = readFileSync(CONTRACTS_PATH, 'utf8');
  const code = stripComments(raw);

  test('has zero runtime imports or dynamic imports', () => {
    const importLines = [...code.matchAll(/^\s*import\s+(.+)$/gm)].map((m) => m[0].trim());
    for (const line of importLines) {
      expect(line, `Expected type-only import, found: ${line}`).toMatch(/^import\s+type\b/);
    }

    const runtimeReexports = [...code.matchAll(/^\s*export\s+(?!type\b)[^;]*\bfrom\s+['"][^'"]+['"]/gm)];
    expect(runtimeReexports).toEqual([]);

    expect(code).not.toMatch(/\bimport\s*\(/);
    expect(code).not.toMatch(/\brequire\s*\(/);
  });

  test('has zero imports from hud, view, story, or three (even type-only)', () => {
    const specifiers = [...code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
    expect(specifiers.length).toBeGreaterThan(0);

    for (const spec of specifiers) {
      expect(spec).not.toMatch(/(^|\/)(hud|view|story)(\/|$)/);
      expect(spec).not.toMatch(/^three(\/|$)/);
    }
  });

  test('routed HUD modules consume read-only view contracts without direct src/sim imports', () => {
    const routedModules = [
      { path: 'src/game/hud/bars.ts', contract: 'HudVitalsView' },
      { path: 'src/game/hud/currencies.ts', contract: 'HudCurrenciesView' },
      { path: 'src/game/hud/prompt.ts', contract: 'HudPromptView' },
    ] as const;

    for (const mod of routedModules) {
      const modCode = stripComments(readFileSync(join(ROOT, mod.path), 'utf8'));
      const specifiers = [...modCode.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
      expect(specifiers, `${mod.path} should import contracts from ../contracts`).toContain('../contracts');
      expect(modCode, `${mod.path} should reference ${mod.contract}`).toContain(mod.contract);
      for (const spec of specifiers) {
        expect(spec, `${mod.path} must not directly import from src/sim`).not.toMatch(/(^|\/)sim(\/|$)/);
      }
    }
  });
});

describe('cross-layer contract type guards', () => {
  test('isFloatTextEntry validates float text entries', () => {
    const valid: FloatTextEntry = { id: 1, x: 120, y: 240, text: '42', style: 'crit' };
    expect(isFloatTextEntry(valid)).toBe(true);
    expect(isFloatTextEntry(null)).toBe(false);
    expect(isFloatTextEntry([])).toBe(false);
    expect(isFloatTextEntry({ ...valid, style: 'unknown' })).toBe(false);
    expect(isFloatTextEntry({ ...valid, x: Number.NaN })).toBe(false);
    expect(isFloatTextEntry({ ...valid, text: 42 })).toBe(false);
  });

  test('isLootLabelEntry validates loot label entries', () => {
    const valid: LootLabelEntry = { id: 9, x: 300, y: 180, name: 'Arc-Baton', tier: 3 };
    expect(isLootLabelEntry(valid)).toBe(true);
    expect(isLootLabelEntry({ ...valid, tier: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isLootLabelEntry({ ...valid, name: null })).toBe(false);
    expect(isLootLabelEntry(undefined)).toBe(false);
  });

  test('isFrameInfo validates frame timing and focus payloads', () => {
    const valid: FrameInfo = {
      tick: 120,
      alpha: 0.5,
      time: 2.0,
      dt: 1 / 60,
      focus: { x: 4.5, z: -2.25 },
      azimuth: 0.78,
    };
    expect(isFrameInfo(valid)).toBe(true);
    expect(isFrameInfo({ ...valid, focus: null })).toBe(false);
    expect(isFrameInfo({ ...valid, focus: { x: 1, z: Number.NaN } })).toBe(false);
    expect(isFrameInfo({ ...valid, tick: '120' })).toBe(false);
  });

  test('isFeedbackCue and isFeedbackOptions validate feedback contracts', () => {
    const cue: FeedbackCue = { hitStop: 2, shake: 0.45, flash: { amount: 0.28, color: 0xd1123f } };
    expect(isFeedbackCue(cue)).toBe(true);
    expect(isFeedbackCue({ ...cue, flash: { amount: 0.2, color: 'red' } })).toBe(false);
    expect(isFeedbackCue({ ...cue, shake: Number.NaN })).toBe(false);

    const optsEmpty: FeedbackOptions = {};
    const optsWithFn: FeedbackOptions = { isElite: (entity) => entity > 0 };
    expect(isFeedbackOptions(optsEmpty)).toBe(true);
    expect(isFeedbackOptions(optsWithFn)).toBe(true);
    expect(isFeedbackOptions({ isElite: 'yes' })).toBe(false);
    expect(isFeedbackOptions(null)).toBe(false);
  });

  test('isStoryDialogSnapshot and isNarratorContract validate story contracts', () => {
    const dialog: StoryDialogSnapshot = {
      lines: [{ speaker: 'supervisor', line: 'Check the reel.', card: 'Sector I' }],
      choices: [{ index: 0, text: 'Acknowledge' }],
    };
    expect(isStoryDialogSnapshot(dialog)).toBe(true);
    expect(isStoryDialogSnapshot({ lines: [{ speaker: 'a', line: 'b' }], choices: [] })).toBe(true);
    expect(isStoryDialogSnapshot({ lines: [{ speaker: 1, line: 'b' }], choices: [] })).toBe(false);
    expect(isStoryDialogSnapshot({ lines: [], choices: [{ index: '0', text: 'x' }] })).toBe(false);

    const narrator: NarratorContract = {
      update: () => [],
      greet: () => [{ speaker: 'merchant', line: 'Requisition active.' }],
      conversation: () => dialog,
      choose: () => {},
      ending: () => '',
      collapse: () => [],
      decay: () => 0.2,
      save: () => null,
    };
    expect(isNarratorContract(narrator)).toBe(true);
    expect(isNarratorContract({ update: () => [], greet: () => [], decay: () => 0, save: () => null })).toBe(
      true,
    );
    expect(isNarratorContract({ update: () => [], greet: () => [], decay: 'bad', save: () => null })).toBe(
      false,
    );
    expect(isNarratorContract({ ...narrator, choose: 'not-a-fn' })).toBe(false);
  });

  test('isViewLifecycleContract validates view update/dispose lifecycle', () => {
    const view: ViewLifecycleContract = {
      update: () => {},
      dispose: () => {},
    };
    expect(isViewLifecycleContract(view)).toBe(true);
    expect(isViewLifecycleContract({ update: () => {} })).toBe(false);
    expect(isViewLifecycleContract(null)).toBe(false);
  });

  test('isHudActionIntent validates every HUD intent variant', () => {
    const intents: HudActionIntent[] = [
      { type: 'command', command: { type: 'useStim' } },
      { type: 'flow', action: 'start' },
      { type: 'openStation', station: 'merchant' },
      { type: 'openStation', station: null },
      { type: 'toggleInventory', open: true },
      { type: 'toggleInventory' },
      { type: 'settings', patch: { reducedMotion: true } },
      { type: 'uiSound', name: 'click' },
      { type: 'chooseStory', index: 1 },
      { type: 'newTake' },
      { type: 'debugAction', action: { type: 'toggle_god' } },
    ];
    for (const intent of intents) {
      expect(isHudActionIntent(intent)).toBe(true);
    }

    expect(isHudActionIntent({ type: 'flow', action: 'invalid' })).toBe(false);
    expect(isHudActionIntent({ type: 'openStation', station: 'unknown' })).toBe(false);
    expect(isHudActionIntent({ type: 'chooseStory', index: -1 })).toBe(false);
    expect(isHudActionIntent({ type: 'chooseStory', index: 1.5 })).toBe(false);
    expect(isHudActionIntent({ type: 'uiSound', name: 'boom' })).toBe(false);
    expect(isHudActionIntent({ type: 'command', command: {} })).toBe(false);
    expect(isHudActionIntent({ type: 'unknown' })).toBe(false);
    expect(isHudActionIntent(null)).toBe(false);
  });

  test('isHudReadonlySnapshot validates readonly HUD snapshots', () => {
    const snapshot: HudReadonlySnapshot = {
      flow: 'playing',
      scene: 'tenement',
      place: 'TENEMENT ROW',
      depth: 1,
      hp: 85,
      hpMax: 100,
      energy: 60,
      energyMax: 100,
      compliance: 25,
      friction: 10,
      streak: 3,
      stims: 2,
      currencies: { scrip: 120, tape: 14, redactions: 1 },
      kills: 18,
      items: [],
      equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
      sheet: {},
      prompt: { station: 'gate', text: 'F Open the gate schedule' },
      openStation: null,
      stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
      telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 1, bestDepth: 1 },
      map: { w: 4, h: 4, tiles: [1, 1, 1, 1], rev: 1 },
      me: { x: 2, z: 3, angle: 0 },
      azimuth: 0.5,
      dots: [{ x: 4, z: 5, kind: 'enemy' }],
      barks: [{ id: 1, speaker: 'k04', line: 'Signal clear.' }],
      conversation: null,
      collapsePhase: 'idle',
      floats: [{ id: 1, x: 100, y: 200, text: '15', style: 'hit' }],
      loot: [{ id: 2, x: 150, y: 220, name: 'Relay Vest', tier: 2 }],
      decay: 0.15,
      settings: {
        master: 0.8,
        effects: 0.9,
        ambience: 0.8,
        reducedMotion: false,
        subtitles: true,
        combatText: true,
        enemyNameplates: true,
        textScale: 1,
        quality: 'ultra',
      },
      fps: 60,
    };

    expect(isHudReadonlySnapshot(snapshot)).toBe(true);
    expect(isHudVitalsView(snapshot)).toBe(true);
    expect(isHudCurrenciesView(snapshot)).toBe(true);
    expect(isHudPromptView(snapshot)).toBe(true);
    expect(isHudReadonlySnapshot({ ...snapshot, flow: 'broken' })).toBe(false);
    expect(isHudReadonlySnapshot({ ...snapshot, scene: 'unknown' })).toBe(false);
    expect(isHudReadonlySnapshot({ ...snapshot, hp: Number.NaN })).toBe(false);
    expect(isHudReadonlySnapshot({ ...snapshot, floats: [{ bad: true }] })).toBe(false);
    expect(isHudReadonlySnapshot({ ...snapshot, settings: { ...snapshot.settings, quality: 'bad' } })).toBe(
      false,
    );
  });

  test('isHudVitalsView, isHudCurrenciesView, and isHudPromptView validate read-only HUD view slices', () => {
    const vitals: HudVitalsView = {
      hp: 80,
      hpMax: 100,
      energy: 50,
      energyMax: 100,
      compliance: 30,
      friction: 15,
      decay: 0.2,
      character: { level: 4 },
    };
    expect(isHudVitalsView(vitals)).toBe(true);
    expect(isHudVitalsView({ ...vitals, character: undefined })).toBe(true);
    expect(isHudVitalsView({ ...vitals, hp: Number.NaN })).toBe(false);
    expect(isHudVitalsView({ ...vitals, character: { level: '4' } })).toBe(false);
    expect(isHudVitalsView(null)).toBe(false);

    const currencies: HudCurrenciesView = {
      currencies: { scrip: 250, tape: 12, redactions: 2 },
      stims: 3,
      scene: 'tenement',
      place: 'TENEMENT ROW',
      depth: 2,
      streak: 5,
    };
    expect(isHudCurrenciesView(currencies)).toBe(true);
    expect(isHudCurrenciesView({ ...currencies, scene: 'invalid' })).toBe(false);
    expect(isHudCurrenciesView({ ...currencies, currencies: { scrip: 1, tape: 2 } })).toBe(false);
    expect(isHudCurrenciesView({ ...currencies, stims: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isHudCurrenciesView(undefined)).toBe(false);

    const promptActive: HudPromptView = { prompt: { station: 'merchant', text: 'F Requisition' } };
    const promptEmpty: HudPromptView = { prompt: null };
    expect(isHudPromptView(promptActive)).toBe(true);
    expect(isHudPromptView(promptEmpty)).toBe(true);
    expect(isHudPromptView({ prompt: { station: 'unknown', text: 'F Open' } })).toBe(false);
    expect(isHudPromptView({ prompt: { station: 'merchant', text: 123 } })).toBe(false);
    expect(isHudPromptView({})).toBe(false);
  });
});
