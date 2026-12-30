import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import {
  createTerminalHologramMaterial,
  MAX_HOLOGRAM_EMISSIVE,
} from '../../src/engine/materials/terminalHologram';
import { createHubInteractionRouter } from '../../src/game/game/hubInteractionRouter';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { formatSpeakerDisplayName } from '../../src/game/hud/conversation';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { createFoundryHubLandmarksRig } from '../../src/game/view/level/hubLandmarks';
import { createStations } from '../../src/game/view/level/stations/stationsView';
import { createSim, destroySim } from '../../src/sim/create';
import { buildLevel } from '../../src/sim/level';
import type { StationKind } from '../../src/sim/level/schema';
import type { ZoneClearanceStatus } from '../../src/sim/systems/sectorProgress';
import type { Command } from '../../src/sim/world/actions';

const raf = () => new Promise<number>((r) => requestAnimationFrame(r));

let canvas: HTMLCanvasElement;
let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
const errors: string[] = [];
const onError = (e: ErrorEvent) => errors.push(String(e.message));

beforeAll(async () => {
  window.addEventListener('error', onError);
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.2, 140);
  camera.position.set(16, 18, 22);
  camera.lookAt(16, 0, 15);
  scene.add(new THREE.HemisphereLight(0xffcc88, 0x101318, 1.3));
});

afterAll(() => {
  window.removeEventListener('error', onError);
  renderer.dispose();
  canvas.remove();
});

describe('Outpost II Hub Services: TSL Terminal Holograms, Foundry Diorama & Station HUD (WebGL 2)', () => {
  test('TSL terminalHologram, Outpost II stationsView holograms, and Foundry 3-zone diorama render cleanly', async () => {
    expect(MAX_HOLOGRAM_EMISSIVE).toBe(3.2);
    const holo = createTerminalHologramMaterial({ accentHex: 0xffb347, secondaryHex: 0x18e0d0 });
    holo.update(1.5, 1.1);

    const hubLevel = buildLevel('hub', 7, 1);
    const baseMat = new THREE.MeshStandardNodeMaterial({ color: 0x22262e, roughness: 0.7, metalness: 0.4 });
    const stationsPart = createStations(hubLevel, baseMat);
    await stationsPart.ready;
    expect(stationsPart.mesh).not.toBeNull();
    if (stationsPart.mesh) {
      scene.add(stationsPart.mesh);
      expect(stationsPart.mesh.getObjectByName('hub2-holo-sign-merchant')).toBeDefined();
    }

    const diorama = createFoundryHubLandmarksRig(scene);
    diorama.syncDiorama(2, false, 1 / 60);

    stationsPart.update(1.5);
    await raf();
    renderer.render(scene, camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    diorama.dispose();
    stationsPart.dispose();
    if (stationsPart.mesh) scene.remove(stationsPart.mesh);
    baseMat.dispose();
    holo.dispose();
    expect(errors).toEqual([]);
  }, 45_000);

  describe('Outpost II HUD Station Modals', () => {
    let host: HTMLElement;
    let store: StoreApi<HudState>;
    let commands: Command[];
    let hud: Hud;

    beforeEach(() => {
      host = document.createElement('div');
      document.body.append(host);
      commands = [];
      const intents: HudIntents = {
        command: (c) => commands.push(c),
        flow: () => {},
        openStation: () => {},
        toggleInventory: () => {},
        settings: () => {},
        uiSound: () => {},
      };
      store = createHudStore();
      hud = createHud(host, store, intents);
    });

    afterEach(() => {
      hud.dispose();
      host.remove();
    });

    const gateZone = (id: string, label: string, status: ZoneClearanceStatus, unlocked: boolean) => ({
      id,
      label,
      status,
      unlocked,
      level: 9,
      floors: 4,
      nextFloor: 1,
    });

    const baseOutpost2State = (): Partial<HudState> => ({
      flow: 'playing',
      scene: 'hub',
      depth: 1,
      currencies: { scrip: 1000, tape: 40, redactions: 10 },
      stock: {
        merchant: [],
        gaffer: [],
        supervisor: [],
        gamblePrice: 60,
        stimPrice: 25,
        restockPrice: 120,
      },
      items: [
        {
          id: 401,
          kind: 'chest',
          base: 'kevlar_rig',
          name: 'Foundry Plate',
          tier: 2,
          level: 8,
          weaponClass: 'halberd',
          stats: { armor: 10 },
          affixes: [{ id: 'flat_armor', stat: 'armor', value: 4, paradox: false }],
          effects: [],
          sockets: null,
          calibration: 0,
          flavor: 'Stained in slag.',
          value: 40,
        },
      ],
      sector2: {
        zoneId: 'hub_foundry',
        thermalMeter: 0,
        overheated: false,
        heatWarning: false,
        heatShieldTier: 1,
        heatShieldCharge: 12,
        heatShieldMaxCharge: 20,
        heatShieldRemainingTicks: 1800,
        ferrofluidSurgePhase: 'ebb',
        ferrofluidSurgeLevel: 0.15,
        resonanceIntensity: 0,
        coolantVials: 0,
        cleatPairs: 0,
        cleatSteps: 0,
        speedMultiplier: 1,
        inLandmarkShield: false,
        landmarkShieldPct: 0,
      },
      outpost2: {
        hubId: 'hub_foundry',
        unlocked: true,
        restockTier: 2,
        restockCostScrip: 260,
        repairCostScrip: 18,
        standingPoints: 180,
        standingTier: 2,
        maxCalibrationPip: 7,
        restockCycle: 1,
        unlockedRecipes: ['foundry_smelt_gear', 'foundry_scrip_to_tape', 'foundry_smelt_reforge'],
        unlockedConsumableIds: [],
        consumableInventory: {},
        zoneClearances: {
          sodium_lightbox: 'cleared',
          ferrofluid_forge: 'uncleared',
          amber_dew: 'uncleared',
        },
        capstoneDefeated: false,
      },
      outpostGate: {
        depth: 1,
        sector: 'SECTOR II — SODIUM FOUNDRY',
        zones: [
          gateZone('sodium_lightbox', 'SODIUM LIGHTBOX', 'cleared', true),
          gateZone('ferrofluid_forge', 'FERROFLUID FORGE', 'uncleared', true),
          gateZone('amber_dew', 'AMBER DEW', 'uncleared', false),
        ],
        back: [{ hubId: 'projection_sanctuary', label: 'OUTPOST I // PROJECTION SANCTUARY', closed: null }],
        onward: { hubId: 'hub_gallery', label: 'OUTPOST III // OPTIC SANCTUARY', closed: 'zones' },
        finale: null,
      },
    });

    test('merchant modal triggers outpost2_upgrade_restock and outpost2_repair', () => {
      store.setState({ ...baseOutpost2State(), openStation: 'merchant' });
      host.querySelector<HTMLButtonElement>('[data-testid=outpost2-upgrade-restock]')?.click();
      host.querySelector<HTMLButtonElement>('[data-testid=outpost2-repair]')?.click();

      expect(commands).toContainEqual({ type: 'outpost2_upgrade_restock' });
      expect(commands).toContainEqual({ type: 'outpost2_repair' });
    });

    test('the merchant sells one stim only and says what the current and the next tier give', () => {
      const base = baseOutpost2State();
      store.setState({ ...base, openStation: 'merchant' });
      const panel = () => host.querySelector('[data-testid=outpost2-merchant-services]')?.textContent ?? '';
      expect(host.querySelector('[data-testid=buy-stim]')).not.toBeNull();
      expect(host.textContent).not.toMatch(/slag-guard|canister|condenser/i);
      expect(panel()).toContain('Repairs 15% cheaper, heat shield up to MK-II');
      expect(panel()).toContain('Tier 3: Repairs 30% cheaper, heat shield up to MK-III');
      if (base.outpost2)
        store.setState({ outpost2: { ...base.outpost2, restockTier: 3, restockCostScrip: 0 } });
      expect(panel()).toContain('Repairs 30% cheaper');
      expect(host.querySelector('[data-testid=outpost2-next-tier]')).toBeNull();
    });

    test('the field supplies say what they do, when they work, how many you hold and why you cannot buy', () => {
      const base = baseOutpost2State();
      store.setState({ ...base, openStation: 'merchant' });
      const list = () => host.querySelector('[data-testid=outpost2-field-supplies]')?.textContent ?? '';
      const buy = (id: string) => host.querySelector<HTMLButtonElement>(`[data-testid=outpost2-buy-${id}]`);
      expect(list()).toContain('Breaks by itself when you would overheat');
      expect(list()).toContain('60% less drift for 30 seconds');
      buy('sodium_coolant_vial')?.click();
      buy('ferro_traction_cleats')?.click();
      expect(commands).toContainEqual({ type: 'outpost2_buy_consumable', itemId: 'sodium_coolant_vial' });
      expect(commands).toContainEqual({ type: 'outpost2_buy_consumable', itemId: 'ferro_traction_cleats' });
      if (!base.outpost2) throw Error('no Outpost II state');
      store.setState({
        outpost2: { ...base.outpost2, restockTier: 1, consumableInventory: { sodium_coolant_vial: 4 } },
      });
      expect(list()).toContain('You hold 4 of 4');
      expect(list()).toContain('You carry the most you can hold');
      expect(list()).toContain('Needs Restock Tier 2');
      expect(buy('ferro_traction_cleats')?.getAttribute('aria-disabled')).toBe('true');
    });

    test('gaffer modal triggers outpost2_calibrate_shield and supervisor telemetry displays Sector 2 clearances', () => {
      store.setState({ ...baseOutpost2State(), openStation: 'gaffer' });
      host.querySelector<HTMLButtonElement>('[data-testid=outpost2-calibrate-shield-2]')?.click();
      expect(commands).toContainEqual({ type: 'outpost2_calibrate_shield', tier: 2 });

      store.setState({ openStation: 'supervisor' });
      const logText = host.querySelector('[data-testid=telemetry-log]')?.textContent ?? '';
      expect(logText).toContain('Sodium Lightbox');
      expect(logText).toContain('CLEARED');
      expect(logText).toContain('Cobalt Leviathan');
    });

    test('Restock price shown and refused: the price stands beside the button, which is disabled without the Scrip', () => {
      const base = baseOutpost2State();
      store.setState({ ...base, openStation: 'proptable' });
      const btn = () => host.querySelector<HTMLButtonElement>('[data-testid=outpost2-restock-btn]');
      expect(btn()?.textContent).toBe('RESTOCK KIOSK');
      const price = btn()?.parentElement?.querySelector('.price.cur-scrip');
      expect(price?.textContent).toContain('120');
      expect(price?.querySelector('svg, img, .icon')).not.toBeNull();
      expect(btn()?.getAttribute('aria-disabled')).toBeNull();

      store.setState({ currencies: { scrip: 119, tape: 40, redactions: 10 } });
      expect(btn()?.getAttribute('aria-disabled')).toBe('true');
      expect(host.querySelector('[data-testid=outpost2-craft-summary]')?.textContent).toContain(
        'Restock: 1 Scrip missing',
      );
    });

    test('Prices before the click: price, disabled button and missing amount at furnace, bench and booth', () => {
      const base = baseOutpost2State();
      const text = (sel: string) => host.querySelector(sel)?.textContent ?? '';
      const off = (sel: string) => host.querySelector(sel)?.getAttribute('aria-disabled');
      const level = (n: number) =>
        ({ level: n, xp: 0, xpNext: 1, weaponClass: 'baton', hasWeapon: true }) as const;
      store.setState({ ...base, openStation: 'proptable', character: level(1) });
      expect(text('[data-testid=outpost2-craft-items]')).toContain('Rare only from level');
      expect(off('[data-testid=outpost2-reforge-401]')).toBe('true');
      store.setState({ character: level(10) });
      expect(off('[data-testid=outpost2-reforge-401]')).toBeNull();
      const cal = '[data-key="p:401:cal"]';
      expect(off(cal)).toBeNull();
      store.setState({ currencies: { scrip: 0, tape: 1, redactions: 0 } });
      expect(off(cal)).toBe('true');
      expect(host.querySelector(cal)?.getAttribute('aria-label')).toMatch(
        /\d+ Alloy & Bolts, \d+ Alloy & Bolts missing/,
      );
      expect(text('[data-testid=station-panel]')).toMatch(/Calibrate: \d+ Alloy & Bolts · \d+ missing/);

      store.setState({ openStation: 'dubbing' });
      for (const key of ['ws:op:reroll', 'ws:item:401', 'ws:affix:0'])
        host.querySelector<HTMLButtonElement>(`[data-key="${key}"]`)?.click();
      expect(off('[data-testid=workshop-confirm]')).toBe('true');
      expect(text('[data-testid=workshop-preview]')).toMatch(/\d+ Scrip missing/);

      store.setState({ openStation: 'vending' });
      expect(off('[data-testid=vending-pull]')).toBe('true');
      expect(text('[data-testid=station-panel]')).toContain('60 Scrip missing');
    });

    test('Empty gem vendors say from which level they sell, and only then that they are sold out', () => {
      const at = (n: number) =>
        ({ level: n, xp: 0, xpNext: 1, weaponClass: 'baton', hasWeapon: true }) as const;
      for (const station of ['gaffer', 'supervisor'] as const) {
        store.setState({ ...baseOutpost2State(), openStation: station, character: at(1) });
        const line = () => host.querySelector(`[data-testid=stock-empty-${station}]`)?.textContent;
        expect(line()).toMatch(/^Nothing for you yet\. Sells Rare modules from level \d+\.$/);
        store.setState({ character: at(30) });
        expect(line()).toBe('Sold out.');
      }
    });

    test('proptable modal triggers Foundry smelt-reforge crafting & restock; gate modal deploys Sector 2 zones', () => {
      store.setState({
        ...baseOutpost2State(),
        openStation: 'proptable',
        character: { level: 9, xp: 0, xpNext: 1, weaponClass: 'baton', hasWeapon: true },
      });
      host.querySelector<HTMLButtonElement>('[data-testid=outpost2-restock-btn]')?.click();
      host.querySelector<HTMLButtonElement>('[data-testid=outpost2-craft-scrip-to-tape]')?.click();
      host.querySelector<HTMLButtonElement>('[data-testid=outpost2-reforge-401]')?.click();

      expect(commands).toContainEqual({ type: 'outpost_restock', hubId: 'hub_foundry' });
      expect(commands).toContainEqual({
        type: 'outpost_craft',
        hubId: 'hub_foundry',
        request: { recipeId: 'foundry_scrip_to_tape' },
      });
      expect(commands).toContainEqual({
        type: 'outpost_craft',
        hubId: 'hub_foundry',
        request: { recipeId: 'foundry_smelt_reforge', itemId: 401 },
      });

      store.setState({ openStation: 'gate' });
      const ferroBtn = host.querySelector<HTMLButtonElement>('[data-testid=gate-zone-ferrofluid_forge]');
      const amberBtn = host.querySelector<HTMLButtonElement>('[data-testid=gate-zone-amber_dew]');
      expect(ferroBtn?.getAttribute('aria-disabled')).toBeNull();
      expect(amberBtn?.getAttribute('aria-disabled')).toBe('true');
      expect(host.querySelector('[data-testid=gate-hub-transit]')?.textContent).toContain(
        'Clear all three zones of SECTOR II',
      );
      amberBtn?.click();
      expect(commands).not.toContainEqual({ type: 'deploy_sector2_zone', zoneId: 'amber_dew' });
      ferroBtn?.click();
      host.querySelector<HTMLButtonElement>('[data-testid=gate-hub-projection_sanctuary]')?.click();

      expect(commands).toContainEqual({ type: 'deploy_sector2_zone', zoneId: 'ferrofluid_forge' });
      expect(commands).toContainEqual({ type: 'travel_hub', hubId: 'projection_sanctuary' });
    });

    test('the last gate names what is missing, and leads into the finale once nothing is', () => {
      const gate = baseOutpost2State().outpostGate;
      if (!gate) throw new Error('no gate');
      const story = { chapter15Told: true, knowledge: 72 };
      const last = { ...gate, depth: 4, onward: null };
      store.setState({
        ...baseOutpost2State(),
        depth: 4,
        outpost2: null,
        openStation: 'gate',
        outpostGate: { ...last, finale: { missing: ['level', 'knowledge'], story } },
      });
      const button = () => host.querySelector<HTMLButtonElement>('[data-testid=gate-finale]');
      expect(button()?.getAttribute('aria-disabled')).toBe('true');
      const text = host.querySelector('[data-testid=gate-last]')?.textContent;
      expect(text).toContain('Reach level 30.');
      expect(text).toContain('Replay any zone. Enemies match your level.');
      expect(text).toContain('72 of 90');
      button()?.click();
      expect(commands).toEqual([]);

      store.setState({ outpostGate: { ...last, finale: { missing: [], story } } });
      // The same name as on arrival, in one line like the buttons of the Zones.
      expect(button()?.textContent).toBe('ENTER // SUB-LEVEL 00 // CONDENSER PLENUM (LV 30)');
      expect(button()?.offsetHeight).toBe(
        host.querySelector<HTMLElement>('[data-testid^=gate-zone-]')?.offsetHeight,
      );
      button()?.click();
      expect(commands).toEqual([{ type: 'deploy_finale', ...story }]);
    });

    test('createHubInteractionRouter at hubDepth 1 routes gaffer, proptable, and vending cleanly, and OUTPOST2 speaker vending is SUNIL ABERNATHY-KOWAL', () => {
      expect(formatSpeakerDisplayName('vending')).toBe('SUNIL ABERNATHY-KOWAL');

      const sim = createSim({ seed: 7, scene: 'hub', depth: 1 });
      try {
        const openedStations: Array<{ station: StationKind; shortcut: boolean }> = [];
        const greeted: Array<{ station: StationKind; knot?: string }> = [];
        let stashOpened = 0;
        let convActive = false;

        const router = createHubInteractionRouter({
          sim,
          hud: {
            toggleCalibrationBench: () => {},
            updateCalibrationBench: () => {},
            setOutpostPanelCallbacks: () => {},
            capturesInput: () => false,
            toggleStash: (open) => {
              if (open) stashOpened++;
            },
            updateStash: () => {},
          },
          openStationPanel: (station, shortcut) => {
            openedStations.push({ station, shortcut });
          },
          seenBeatIds: new Set(['hub2_gaffer_arrival']),
          greetOperator: (station, inkKnot) => {
            greeted.push({ station, knot: inkKnot });
            if (station === 'vending') convActive = true;
          },
          hasActiveConversation: () => convActive,
        });

        // gaffer -> stationPanel('gaffer') (shield_calibration), NOT Outpost-04 calibrationBench
        router.openHubStation('gaffer', false);
        expect(openedStations).toContainEqual({ station: 'gaffer', shortcut: false });

        // proptable -> stationPanel('proptable') (foundry_forge)
        router.openHubStation('proptable', false);
        expect(openedStations).toContainEqual({ station: 'proptable', shortcut: false });

        // vending -> greets Sunil ('greet_foundry_vending') first, then opens stashPanel when conversation ends
        router.openHubStation('vending', false);
        expect(greeted).toContainEqual({ station: 'vending', knot: 'greet_foundry_vending' });
        expect(stashOpened).toBe(0);
        router.syncConversationHandoff({ lines: [] });
        convActive = false;
        router.syncConversationHandoff(null);
        expect(stashOpened).toBe(1);
      } finally {
        destroySim(sim);
      }
    });

    test('depth 2 (outpost2: null) does NOT render Outpost II Foundry sections in merchant, stockvendor, or proptable', () => {
      store.setState({ ...baseOutpost2State(), depth: 2, outpost2: null, openStation: 'merchant' });
      expect(host.querySelector('[data-testid=outpost2-merchant-services]')).toBeNull();
      expect(host.querySelector('[data-testid=outpost2-repair-row]')).toBeNull();

      store.setState({ openStation: 'gaffer' });
      expect(host.querySelector('[data-testid=outpost2-heat-shield-section]')).toBeNull();

      store.setState({ openStation: 'proptable' });
      expect(host.querySelector('[data-testid=outpost2-foundry-craft]')).toBeNull();
    });
  });
});
