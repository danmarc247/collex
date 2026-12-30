/** The furniture of a level: what stands, and the pieces of what broke. */
import type * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level } from '../../../../sim/level';
import type { SimEvent } from '../../../../sim/world/events';
import type { FrameInfo, ViewContext } from '../../types';
import type { ZonePalette } from '../harmony/zonePalettes';
import { Breakup } from './breakup';
import { createProps, type PropsPart } from './propsView';

export interface Furniture extends PropsPart {
  /** All pieces, or null where nothing can break. */
  readonly pieces: THREE.Mesh | null;
  /** Sends off what broke in this picture and moves all pieces. */
  fly(events: readonly SimEvent[], frame: FrameInfo, ctx: ViewContext): void;
}

/** Takes the arguments of `createProps`. */
export function createFurniture(
  level: Level,
  material: THREE.Material,
  overrides: Parameters<typeof createProps>[2],
  compact: boolean,
  palette: ZonePalette,
): Furniture {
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
    },
  });
}
