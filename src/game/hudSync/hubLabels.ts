import type { StationKind } from '../../sim/level';
import { NPC_METADATA } from '../../sim/npc/hubRoutines/schedules.data';
import { PLAYER } from '../../sim/tuning';
import type { CameraRig } from '../camera';
import type { HubLabel } from '../hud/state';
import type { Project } from './project';
import type { HudSyncOptions, Viewport } from './types';

export function createHubLabels(project: Project, pointer: HudSyncOptions['pointer']) {
  const pool: HubLabel[] = [];
  const labels: HubLabel[] = [];
  return (
    stations: readonly { kind: StationKind; x: number; z: number }[],
    inHub: boolean,
    near: string,
    always: boolean,
    rig: CameraRig,
    vp: Viewport,
    crew?: readonly import('../view/types').HubCrewAnchor[],
    focus?: { x: number; z: number },
    guideGate = false,
  ) => {
    labels.length = 0;
    if (!inHub) return labels;
    for (let i = 0; i < stations.length + (crew?.length ?? 0); i++) {
      const anchor = stations[i] ?? crew?.[i - stations.length];
      if (!anchor) continue;
      const { x, z } = anchor;
      const kind = 'kind' in anchor ? anchor.kind : null;
      const name = 'id' in anchor ? NPC_METADATA[anchor.id].displayName : '';
      if (kind === 'exit') continue;
      const top = project(rig, x, 2.2, z, vp);
      if (!top.ok) continue;
      // The projector reuses its result, so save the anchor before projecting the base.
      const left = top.x;
      const y = top.y;
      const base = project(rig, x, 0, z, vp);
      const outside = left < 0 || left > vp.w || y > vp.h || base.y < 48;
      if (outside && !(guideGate && always && kind === 'gate')) continue;
      const nearby = kind
        ? kind === near
        : focus && Math.hypot(focus.x - x, focus.z - z) <= PLAYER.stationRange;
      if (!always && !nearby) {
        if (!pointer?.inside) continue;
        const px = ((pointer.x + 1) * vp.w) / 2;
        const py = ((1 - pointer.y) * vp.h) / 2;
        const radius = Math.max(16, (base.y - y) * 0.55);
        if (Math.abs(px - left) > radius || py < y - 8 || py > base.y + radius / 2) continue;
      }
      let label = pool[labels.length];
      if (!label) {
        label = { kind, name, x: left, y };
        pool.push(label);
      }
      label.name = name;
      label.kind = kind;
      label.x = left;
      label.y = outside ? Math.max(100, Math.min(vp.h - 100, y)) : y;
      label.direction = outside ? (left < 0 ? '←' : left > vp.w ? '→' : y > vp.h ? '↓' : '↑') : '';
      labels.push(label);
    }
    return labels;
  };
}
