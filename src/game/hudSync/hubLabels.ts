import type { StationKind } from '../../sim/level';
import { HUB_CREW_CAST, NPC_METADATA } from '../../sim/npc/crewCast';
import { stationAvailable } from '../../sim/systems';
import { PLAYER } from '../../sim/tuning';
import type { ShiftIntroStateId } from '../../sim/world/shiftIntro';
import type { CameraRig } from '../camera';
import type { HubLabel } from '../contracts/hudState';
import {
  crewServices,
  type HubCrewAnchor,
  type HubOperatorAnchor,
  shiftContact,
} from '../contracts/shiftContact';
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
    crew?: readonly HubCrewAnchor[],
    focus?: { x: number; z: number },
    guideGate = false,
    beat?: ShiftIntroStateId,
    npcs?: readonly { id: string; idleLine: string }[],
    onboardingStage: 0 | 1 | 2 | 3 = 3,
    training = 30,
    depth = 0,
    operators?: readonly HubOperatorAnchor[],
    talk?: StationKind,
  ) => {
    labels.length = 0;
    if (!inHub) return labels;
    const target = shiftContact(beat);
    const moving = target && crew?.some((person) => crewServices[person.id] === target);
    const suppressSecondary = onboardingStage === 1 && beat !== undefined && beat !== 'complete';
    for (let i = 0; i < stations.length + (crew?.length ?? 0); i++) {
      const anchor = stations[i] ?? crew?.[i - stations.length];
      if (!anchor) continue;
      // One label per speaker. A desk must not acquire a second talk icon when its owner walks away.
      if ('kind' in anchor && crew?.some((person) => crewServices[person.id] === anchor.kind)) continue;
      const operator = 'kind' in anchor ? operators?.find((o) => o.kind === anchor.kind) : undefined;
      const { x, z } = operator ?? anchor;
      const kind = 'kind' in anchor ? anchor.kind : null;
      const service = 'id' in anchor ? crewServices[anchor.id] : undefined;
      const guided = target !== null && (moving ? service === target : kind === target);
      const name = 'id' in anchor ? NPC_METADATA[anchor.id].displayName : '';
      if (kind === 'exit') continue;
      if (!stationAvailable(kind ?? service ?? '', depth, training)) continue;
      const top = project(rig, x, 2.2, z, vp);
      if (!top.ok) continue;
      // The projector reuses its result, so save the anchor before projecting the base.
      const left = top.x;
      const y = top.y;
      const base = project(rig, x, 0, z, vp);
      const outside = left < 0 || left > vp.w || y > vp.h || base.y < 48;
      if (outside && !guided && !(guideGate && always && kind === 'gate')) continue;
      const actor = service && 'id' in anchor ? HUB_CREW_CAST.find((c) => c.look === anchor.id) : undefined;
      const idleLine = actor && !outside ? npcs?.find((n) => n.id === actor.npcId)?.idleLine : undefined;
      const nearby = kind
        ? kind === near
        : focus && Math.hypot(focus.x - x, focus.z - z) <= PLAYER.stationRange;
      const stationKind = kind ?? service;
      if (
        suppressSecondary &&
        !guided &&
        !nearby &&
        (stationKind === 'vending' ||
          stationKind === 'proptable' ||
          stationKind === 'dubbing' ||
          stationKind === 'gaffer')
      ) {
        continue;
      }
      if (!guided && !always && !nearby && !idleLine) {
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
      label.idleLine = idleLine;
      const desk = service ? stations.find((s) => s.kind === service) : undefined;
      const inTalkRange =
        focus !== undefined &&
        (Math.hypot(focus.x - x, focus.z - z) <= PLAYER.stationRange ||
          (desk !== undefined && Math.hypot(focus.x - desk.x, focus.z - desk.z) <= PLAYER.stationRange));
      label.speaker = Boolean(service || operator);
      label.talkKey = !!talk && !outside && (kind ?? service) === talk && label.speaker && inTalkRange;
      label.footY = guided ? base.y : undefined;
      label.kind = kind;
      label.x = left;
      label.y = outside ? Math.max(100, Math.min(vp.h - 100, y)) : y;
      label.direction = outside ? (left < 0 ? '←' : left > vp.w ? '→' : y > vp.h ? '↓' : '↑') : '';
      if (guided && outside) {
        const angle = Math.atan2(base.y - vp.h / 2, left - vp.w / 2);
        label.direction =
          ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? '';
      }
      labels.push(label);
    }
    return labels;
  };
}
