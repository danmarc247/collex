/** The furniture of a level: what stands, and the pieces of what broke. */
import { positionWorld, sin, uniform, vec3 } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import { worldToHex } from '../../../../sim/core';
import type { Level, PropKind } from '../../../../sim/level';
import type { SimEvent } from '../../../../sim/world/events';
import type { FrameInfo, ViewContext } from '../../types';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { serviceSites } from '../serviceDrops';
import { Breakup } from './breakup';
import { castingFor, castMetal } from './castings';
import { floorBots } from './critters';
import { presses } from './presses';
import { dressGeometry, dressProp } from './propSurface';
import { createProps, type PropOverride, type PropsPart } from './propsView';

export interface Furniture extends PropsPart {
  /** All pieces, or null where nothing can break. */
  readonly pieces: THREE.Mesh | null;
  /** Sends off what broke in this picture and moves all pieces. */
  fly(events: readonly SimEvent[], frame: FrameInfo, ctx: ViewContext): void;
}

/** A loaded model for one kind; without a template the kit body stays. */
export interface LoadedProp {
  readonly kind: PropKind;
  readonly template: Parameters<typeof dressProp>[1] | null;
}

// The screen beside the Proving Bay needs room for the elite shoulder. Keep its
// foot, contact shadow and fragments together within the original solid hex.
function placeBayMonitor(level: Level): Level {
  const index = level.props.findIndex((prop) => {
    if (prop.kind !== 'telescreen') return false;
    const { col, row } = worldToHex(prop.x, prop.z);
    return col === 33 && row === 10;
  });
  const screen = level.props[index];
  if (!screen) return level;
  const props = level.props.slice();
  props[index] = { ...screen, x: screen.x + 0.3 };
  return { ...level, props };
}

/** Dresses the loaded models in the Zone's colours and owns them until `dispose`. */
export function createFurniture(
  level: Level,
  material: THREE.Material,
  loaded: readonly LoadedProp[],
  compact: boolean,
  palette: ZonePalette,
  tilesetId?: Parameters<typeof dressProp>[3],
  sites: ReturnType<typeof serviceSites> = [],
): Furniture {
  const dressed: PropOverride[] = [];
  const overrides: Partial<Record<PropKind, PropOverride[]>> = {};
  for (const { kind, template } of loaded) {
    if (!template) continue;
    const prop = dressProp(kind, template, palette, tilesetId);
    dressed.push(prop);
    overrides[kind] = [...(overrides[kind] ?? []), prop];
  }
  // The salvaged parts replace alternating rubble, never intact or interactive machinery.
  const casting = tilesetId && castingFor(tilesetId);
  const debris = overrides.rubble;
  const time = uniform(0);
  if (!compact && casting && debris?.length && level.props.filter((p) => p.kind === 'rubble').length > 1) {
    const part = dressGeometry('rubble', castMetal(casting), palette, tilesetId);
    dressed.push(part);
    // A dull reflection drifts over exposed cut edges. Instances have different phases.
    const surface = part.material as THREE.MeshStandardNodeMaterial;
    const phase = positionWorld.x.mul(0.61).add(positionWorld.z.mul(0.34));
    const sweep = sin(phase.add(time.mul(0.64)))
      .max(0)
      .pow(18);
    const glint = vec3(0.028, 0.036, 0.042).mul(sweep).mul(positionWorld.y.mul(6).clamp(0, 1));
    surface.emissiveNode = vec3(surface.emissiveNode as import('../../../../engine/fx').Vec3Node).add(glint);
    debris.push(part);
  }
  const layout = tilesetId === 'projection_sanctuary' ? placeBayMonitor(level) : level;
  const props = createProps(layout, material, overrides, compact, palette);
  const bots = compact || !casting ? undefined : floorBots(level, palette);
  if (bots) props.meshes.push(bots.mesh);
  const machines = compact ? undefined : presses(tilesetId, sites);
  if (machines) props.meshes.push(machines.mesh);
  const breakup = new Breakup({ level: layout, material, palette, few: compact, modelOf: props.modelOf });
  if (breakup.mesh) {
    freezeStaticSubtree(breakup.mesh);
  }
  const { dispose } = props;
  return Object.assign(props, {
    pieces: breakup.mesh,
    fly: (events: readonly SimEvent[], frame: FrameInfo, ctx: ViewContext) => {
      if (!ctx.reducedMotion && !ctx.reduceFlashing) {
        time.value = frame.time;
        machines?.move(frame.time);
      }
      if (!ctx.reducedMotion) bots?.move(frame.time);
      breakup.update(events, frame, ctx);
    },
    dispose() {
      dispose();
      breakup.dispose();
      bots?.dispose();
      machines?.dispose();
      for (const prop of dressed) {
        prop.geometry.dispose();
        prop.material.dispose();
      }
    },
  });
}
