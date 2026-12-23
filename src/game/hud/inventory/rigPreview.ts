/** Live 3D preview of the rig: created on the first opening, drawn only while its tab is visible. */

import { ITEM_SLOTS, WEAPON_CLASS_NAMES } from '../../../sim/items';
import { createRigViewport, type RigViewport } from '../character/rigViewport';
import { setHidden, setText } from '../dom';
import type { HudState } from '../state';
import type { CharacterColumn } from './characterColumn';
import { canMountRigCanvas } from './rigFallback';

export function createRigPreview(
  { rigBox, rigMetaEl, rigFallback, rigFallbackStatus }: CharacterColumn,
  isDisposed: () => boolean,
  getState: () => HudState | null,
) {
  let rigViewport: RigViewport | null = null;
  let rigMountAttempted = false;

  function syncRigPreview(s: HudState): void {
    let eqCount = 0;
    for (const slot of ITEM_SLOTS) {
      if (s.equipped[slot]) eqCount += 1;
    }
    const weapon = s.equipped.weapon;
    const weaponClass = weapon?.weaponClass ?? (s.character?.hasWeapon ? s.character.weaponClass : null);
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
        qualityTier: s.settings.quality === 'auto' ? 'ultra' : s.settings.quality,
        reducedMotion: s.settings.reducedMotion,
      });
    }
  }

  function ensureRigViewport(): void {
    if (isDisposed() || rigViewport || rigMountAttempted) return;
    rigMountAttempted = true;
    if (!canMountRigCanvas()) {
      setHidden(rigFallback, false);
      return;
    }
    const state = getState();
    rigViewport = createRigViewport({
      container: rigBox,
      width: 280,
      height: 196,
      onRendererFailure() {
        rigViewport = null;
        if (!isDisposed()) setHidden(rigFallback, false);
      },
      reducedMotion: state?.settings.reducedMotion,
    });
    setHidden(rigFallback, true);
    if (state) syncRigPreview(state);
  }

  return {
    sync: syncRigPreview,
    setRunning(shouldRun: boolean): void {
      if (shouldRun) {
        ensureRigViewport();
        rigViewport?.setActive(true);
        const state = getState();
        if (state) syncRigPreview(state);
      } else {
        rigViewport?.setActive(false);
      }
    },
    dispose(): void {
      rigViewport?.dispose();
      rigViewport = null;
    },
  };
}
