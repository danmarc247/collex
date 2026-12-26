/**
 * Optional module-level cache for the 5 lazy-loaded HUD modal factories.
 *
 * Production boot never calls `preloadLazyPanels()`, so all 5 modals remain in async Vite chunks
 * until opened or idle-warmed. Once resolved (or preloaded in test suites via `beforeAll`),
 * `createHud()` can mount them synchronously without awaiting another dynamic `import()`.
 */

import type { OutpostPanelCallbacks } from './contracts';
import {
  createLazyControlsHelp,
  createLazyOutpostPanels,
  createLazySkillLoadoutPanel,
  createLazyStationPanel,
  createLazyWorldMap,
  type LazyControlsHelp,
  type LazyOutpostPanels,
  type LazySkillLoadoutPanel,
  type LazyStationPanel,
  type LazyWorldMap,
} from './lazyPanels';
import type { OutpostPanelKind } from './overlayMachine';
import type { SkillLoadoutPanelOptions } from './skillLoadoutPanel';
import type { HudIntents } from './state';
import type { Ui } from './ui';

export interface LazyPanelFactoryCache {
  worldMap: typeof import('./worldMap').createWorldMap | null;
  outpostPanels: typeof import('./outpostPanels').createOutpostPanels | null;
  stationPanel: typeof import('./stations/index').createStationPanel | null;
  skillLoadoutPanel: typeof import('./skillLoadoutPanel').createSkillLoadoutPanel | null;
  controlsHelp: typeof import('./controlsHelp').createControlsHelp | null;
}

export const lazyPanelCache: LazyPanelFactoryCache = {
  worldMap: null,
  outpostPanels: null,
  stationPanel: null,
  skillLoadoutPanel: null,
  controlsHelp: null,
};

let pendingPreload: Promise<void> | null = null;

export function preloadLazyPanels(): Promise<void> {
  if (
    lazyPanelCache.worldMap &&
    lazyPanelCache.outpostPanels &&
    lazyPanelCache.stationPanel &&
    lazyPanelCache.skillLoadoutPanel &&
    lazyPanelCache.controlsHelp
  ) {
    return Promise.resolve();
  }
  if (!pendingPreload) {
    pendingPreload = Promise.all([
      import('./worldMap').then((m) => {
        lazyPanelCache.worldMap = m.createWorldMap;
      }),
      import('./outpostPanels').then((m) => {
        lazyPanelCache.outpostPanels = m.createOutpostPanels;
      }),
      import('./stations/index').then((m) => {
        lazyPanelCache.stationPanel = m.createStationPanel;
      }),
      import('./skillLoadoutPanel').then((m) => {
        lazyPanelCache.skillLoadoutPanel = m.createSkillLoadoutPanel;
      }),
      import('./controlsHelp').then((m) => {
        lazyPanelCache.controlsHelp = m.createControlsHelp;
      }),
    ])
      .then(() => {})
      .catch((err) => {
        pendingPreload = null;
        throw err;
      });
  }
  return pendingPreload;
}

const resolvedWarm = () => Promise.resolve();

export function resolveWorldMap(intents: HudIntents): LazyWorldMap {
  if (lazyPanelCache.worldMap) return Object.assign(lazyPanelCache.worldMap(intents), { warm: resolvedWarm });
  return createLazyWorldMap(intents, () =>
    import('./worldMap').then((m) => {
      lazyPanelCache.worldMap = m.createWorldMap;
      return m;
    }),
  );
}

export function resolveOutpostPanels(
  host: HTMLElement,
  intents: HudIntents,
  onClose: (kind: OutpostPanelKind) => void,
  callbacks?: OutpostPanelCallbacks,
): LazyOutpostPanels {
  if (lazyPanelCache.outpostPanels) {
    return Object.assign(lazyPanelCache.outpostPanels(host, intents, onClose, callbacks), {
      warm: resolvedWarm,
    });
  }
  return createLazyOutpostPanels(host, intents, onClose, callbacks, () =>
    import('./outpostPanels').then((m) => {
      lazyPanelCache.outpostPanels = m.createOutpostPanels;
      return m;
    }),
  );
}

export function resolveStationPanel(ui: Ui, intents: HudIntents): LazyStationPanel {
  if (lazyPanelCache.stationPanel) {
    return Object.assign(lazyPanelCache.stationPanel(ui, intents), { warm: resolvedWarm });
  }
  return createLazyStationPanel(ui, intents, () =>
    import('./stations/index').then((m) => {
      lazyPanelCache.stationPanel = m.createStationPanel;
      return m;
    }),
  );
}

export function resolveSkillLoadoutPanel(options: SkillLoadoutPanelOptions): LazySkillLoadoutPanel {
  if (lazyPanelCache.skillLoadoutPanel) {
    return Object.assign(lazyPanelCache.skillLoadoutPanel(options), { warm: resolvedWarm });
  }
  return createLazySkillLoadoutPanel(options, () =>
    import('./skillLoadoutPanel').then((m) => {
      lazyPanelCache.skillLoadoutPanel = m.createSkillLoadoutPanel;
      return m;
    }),
  );
}

export function resolveControlsHelp(): LazyControlsHelp {
  if (lazyPanelCache.controlsHelp) {
    return Object.assign(lazyPanelCache.controlsHelp(), { warm: resolvedWarm, dispose: () => {} });
  }
  return createLazyControlsHelp(() =>
    import('./controlsHelp').then((m) => {
      lazyPanelCache.controlsHelp = m.createControlsHelp;
      return m;
    }),
  );
}
