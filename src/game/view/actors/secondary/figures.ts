/** Which bones the hanging parts of a figure follow, and the few lines that crowdDraw.ts and drones.ts need. */
import * as THREE from 'three/webgpu';
import type { CharacterRig } from '../character';
import { Lag } from './lag';

/** A figure in a kit: strips follow its hips, spines its chest, claws its forearms. */
export function lagOf(
  rig: Pick<CharacterRig, 'bones'>,
  kit: { readonly body?: THREE.Object3D | null; readonly kit?: string } | null | undefined,
): Lag | null {
  if (!kit) return null;
  if (kit.body) return new Lag([kit.body.matrixWorld, kit.body.matrixWorld, null, null]);
  const bone = (name: string) =>
    rig.bones.find((b) => b.name.replaceAll('.', '') === name)?.matrixWorld ?? null;
  return new Lag([bone('hips'), bone('chest'), bone('lowerarml'), bone('lowerarmr')], kit.kit);
}

/** The lag of a drone, which has no nodes of its own. */
export class DroneLag {
  private readonly at = new THREE.Matrix4();
  private readonly lag = new Lag([this.at, this.at, null, null]);

  constructor(private readonly calm: () => boolean) {}

  /** For the table of the batch. Frozen, everything stays where it is. */
  read(world: THREE.Matrix4, time: number, dist2: number, frozen: boolean): Float32Array {
    this.at.copy(world);
    if (!frozen) this.lag.follow(time, dist2, this.calm());
    return this.lag.out;
  }
}
