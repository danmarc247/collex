/** Live 3D preview of the rig: prepared in idle time or created on opening, drawn only while its tab is visible. */

import { ITEM_SLOTS, WEAPON_CLASS_NAMES } from '../../../sim/items';
import type { RigViewport } from '../character/rigViewport';
import { setHidden, setText } from '../dom';
import type { HudState } from '../state';
import type { CharacterColumn } from './characterColumn';
import { canMountRigCanvas } from './rigFallback';
import { createRigPreload } from './rigPreload';

/** Not part of the start page: it reads the pictures of the game. */
const ahead = () => import('../character/rigViewport/ahead');

export function createRigPreview(
  { rigBox, rigMetaEl, rigFallback, rigFallbackStatus }: CharacterColumn,
  isDisposed: () => boolean,
  getState: () => HudState | null,
) {
  let rigViewport: RigViewport | null = null;
  let running = false;
  let rigMountAttempted = false;
  let preparing = false;
  let frame: ResizeObserver | null = null;

  /** The picture gets the pixels its frame has on screen. */
  function followFrame(viewport: RigViewport): void {
    const { canvas } = viewport;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    frame = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = canvas;
      if (clientWidth && clientHeight) viewport.resize(clientWidth, clientHeight);
    });
    frame.observe(canvas);
  }

  const tierOf = (s: HudState) => (s.settings.quality === 'auto' ? 'ultra' : s.settings.quality);

  function syncRigPreview(s: HudState): void {
    let eqCount = 0;
    for (const slot of ITEM_SLOTS) {
      if (s.equipped[slot]) eqCount += 1;
    }
    const weapon = s.equipped.weapon;
    const weaponClass = weapon?.weaponClass;
    const weaponLabel = weaponClass ? WEAPON_CLASS_NAMES[weaponClass].toUpperCase() : 'UNARMED';
    setText(rigMetaEl, `${weaponLabel} · ${eqCount}/6`);
    setText(rigFallbackStatus, `${weaponLabel} · ${eqCount}/6 SLOTS`);

    if (rigViewport) {
      rigViewport.sync({
        equipped: s.equipped,
        character: s.character ?? null,
        ailments: s.ailments ?? null,
        hp: s.hp,
        hpMax: s.hpMax,
        qualityTier: tierOf(s),
        reducedMotion: s.settings.reducedMotion,
        reduceFlashing: s.settings.reduceFlashing,
      });
    }
  }

  async function ensureRigViewport(): Promise<void> {
    if (isDisposed() || rigViewport || rigMountAttempted) return;
    rigMountAttempted = true;
    if (!canMountRigCanvas()) {
      setHidden(rigFallback, false);
      return;
    }
    const { createRigViewport } = await import('../character/rigViewport');
    if (isDisposed()) return;
    if (!running && !preparing) {
      rigMountAttempted = false;
      return;
    }
    const state = getState();
    rigViewport = createRigViewport({
      container: rigBox,
      width: 280,
      height: 300,
      onRendererFailure() {
        frame?.disconnect();
        rigViewport = null;
        if (!isDisposed()) setHidden(rigFallback, false);
      },
      reducedMotion: state?.settings.reducedMotion,
    });
    followFrame(rigViewport);
    setHidden(rigFallback, true);
    if (state) syncRigPreview(state);
    if (running) rigViewport.setActive(true);
  }

  const preload = createRigPreload(
    () => (running || isDisposed() ? 'none' : ahead().then((a) => a.preloadKind())),
    {
      async files() {
        const s = getState();
        await Promise.all([
          import('../character/rigViewport'),
          s && ahead().then((a) => a.loadFiles(tierOf(s))),
        ]);
      },
      async figure(rest) {
        preparing = true;
        try {
          const { layOutGear } = await import('../character/rigViewport');
          layOutGear();
          await rest();
          await ensureRigViewport();
          await rigViewport?.prepare(rest);
        } finally {
          preparing = false;
        }
      },
    },
  );

  function release(): void {
    frame?.disconnect();
    rigViewport?.dispose();
    rigViewport = null;
    rigMountAttempted = false;
  }

  return {
    sync: syncRigPreview,
    /** Gets the figure ready once play has begun. */
    prepare: preload.update,
    /** The same behind a loading screen. */
    prepareNow: preload.now,
    setRunning(shouldRun: boolean): void {
      running = shouldRun;
      if (shouldRun) {
        if (!rigViewport && !rigMountAttempted)
          void ensureRigViewport().catch((err) => {
            if (isDisposed()) return;
            setHidden(rigFallback, false);
            console.warn('Rig preview unavailable', err);
          });
        // First what K-04 wears now: a prepared figure is drawn at once.
        const state = getState();
        if (state) syncRigPreview(state);
        rigViewport?.setActive(true);
      } else {
        rigViewport?.setActive(false);
        const shut = rigViewport;
        if (shut)
          void ahead().then((a) => {
            if (!running && rigViewport === shut && a.releasesFigure()) release();
          });
      }
    },
    dispose(): void {
      preload.dispose();
      release();
    },
  };
}
