/** Initial values and store creation, independent of the screen and input controllers. */
import { createStore, type StoreApi } from 'zustand/vanilla';
import { DEFAULT_SETTINGS, type HudState } from './state';

export function initialHudState(): HudState {
  const equipped = { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null };
  return {
    flow: 'title',
    scene: 'hub',
    place: '',
    depth: 0,
    hp: 100,
    hpMax: 100,
    energy: 100,
    energyMax: 100,
    dodgeCooling: false,
    compliance: 0,
    friction: 0,
    streak: 0,
    stims: 0,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    kills: 0,
    items: [],
    equipped,
    sheet: {},
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 0 },
    map: { w: 0, h: 0, tiles: [], rev: 0 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    conversation: null,
    collapsePhase: 'idle',
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS },
    ailments: null,
    passives: null,
    skills: null,
    boss: null,
    sectorClearance: null,
    proving: null,
    prologue: null,
    sector2: null,
    outpost2: null,
    fps: 0,
  };
}

export function createHudStore(): StoreApi<HudState> {
  return createStore<HudState>(() => initialHudState());
}
