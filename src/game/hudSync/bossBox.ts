/** Where the boss stands in the picture, so that the boss bar can give way to it (hud/bossBarCover.ts). */
import type { CameraRig } from '../camera';
import type { ScreenBox } from '../hud/screenBox';
import type { ActiveBoss } from './enemies';
import type { Project } from './project';
import { HUD_SYNC } from './tuning.data';
import type { Viewport } from './types';

/** The result is reused every frame; null while there is no boss or it is behind the camera. */
export function createBossBox(project: Project) {
  const box: ScreenBox = { left: 0, top: 0, right: 0, bottom: 0 };
  const { height, halfWidth } = HUD_SYNC.bossBody;
  return {
    read(boss: ActiveBoss, rig: CameraRig, vp: Viewport): ScreenBox | null {
      if (boss.id === -1) return null;
      const { rx, rz } = rig.basis();
      box.left = box.top = Number.POSITIVE_INFINITY;
      box.right = box.bottom = Number.NEGATIVE_INFINITY;
      for (const side of [-halfWidth, halfWidth])
        for (const y of [0, height]) {
          const p = project(rig, boss.x + rx * side, y, boss.z + rz * side, vp);
          if (!p.ok) return null;
          box.left = Math.min(box.left, p.x);
          box.right = Math.max(box.right, p.x);
          box.top = Math.min(box.top, p.y);
          box.bottom = Math.max(box.bottom, p.y);
        }
      return box;
    },
  };
}
