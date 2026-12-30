/** The furniture of a level: what stands, and the pieces of what broke. */
import type * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level, PropKind } from '../../../../sim/level';
import type { SimEvent } from '../../../../sim/world/events';
import type { FrameInfo, ViewContext } from '../../types';
import type { ZonePalette } from '../harmony/zonePalettes';
import { Breakup } from './breakup';
import { dressProp } from './propSurface';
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

/** Dresses the loaded models in the Zone's colours and owns them until `dispose`. */
export function createFurniture(
  level: Level,
  material: THREE.Material,
  loaded: readonly LoadedProp[],
  compact: boolean,
  palette: ZonePalette,
  tilesetId?: Parameters<typeof dressProp>[3],
): Furniture {
  const dressed: PropOverride[] = [];
  const overrides: Partial<Record<PropKind, PropOverride[]>> = {};
  for (const { kind, template } of loaded) {
    if (!template) continue;
    const prop = dressProp(kind, template, palette, tilesetId);
    dressed.push(prop);
    overrides[kind] = [...(overrides[kind] ?? []), prop];
  }
  const props = createProps(level, material, overrides, compact, palette);
  const breakup = new Breakup({ level, material, palette, few: compact, modelOf: props.modelOf });
  if (breakup.mesh) {
    freezeStaticSubtree(breakup.mesh);
  }
  const { dispose } = props;
  return Object.assign(props, {
    pieces: breakup.mesh,
    fly: (events: readonly SimEvent[], frame: FrameInfo, ctx: ViewContext) =>
      breakup.update(events, frame, ctx),
    dispose() {
      dispose();
      breakup.dispose();
      for (const prop of dressed) {
        prop.geometry.dispose();
        prop.material.dispose();
      }
    },
  });
}
