/** The hologram signs above the stations of Outpost II. */

import * as THREE from 'three/webgpu';
import { createTerminalHologramMaterial, type TerminalHologramMaterial } from '../../../../engine/materials';
import type { Station, StationKind } from '../../../../sim/level';
import { screenPlate } from '../../atmosphere';

const COLOURS: Readonly<Record<StationKind, { accent: number; secondary: number }>> = {
  merchant: { accent: 0xffb347, secondary: 0x18e0d0 },
  gaffer: { accent: 0xff6a1f, secondary: 0xffb347 },
  supervisor: { accent: 0x18e0d0, secondary: 0x7a3cff },
  vending: { accent: 0x18e0d0, secondary: 0xffb347 },
  proptable: { accent: 0xc8922a, secondary: 0x18e0d0 },
  dubbing: { accent: 0xd1123f, secondary: 0x18e0d0 },
  gate: { accent: 0x18e0d0, secondary: 0xffb347 },
  exit: { accent: 0x18e0d0, secondary: 0xffb347 },
};
/** Metres above the floor: clear of the tallest model. */
const HEIGHT = 2.72;

export interface FoundrySigns {
  readonly group: THREE.Group;
  /** `calm` holds the light of the signs still. */
  update(time: number, calm?: boolean): void;
  dispose(): void;
}

export function createFoundrySigns(stations: readonly Station[]): FoundrySigns {
  const group = new THREE.Group();
  group.name = 'hub2-signs';
  const geometry = screenPlate(1.75, 0.72);
  const looks = new Map<StationKind, TerminalHologramMaterial>();
  const signs = stations.map((s) => {
    let look = looks.get(s.kind);
    if (!look) {
      const { accent, secondary } = COLOURS[s.kind];
      look = createTerminalHologramMaterial({
        accentHex: accent,
        secondaryHex: secondary,
        baseOpacity: 0.84,
        name: `hub2_terminal_holo_${s.kind}`,
      });
      looks.set(s.kind, look);
    }
    const sign = new THREE.Mesh(geometry, look.material);
    sign.name = `hub2-holo-sign-${s.kind}`;
    const turn = (s.rot * Math.PI) / 2;
    const ahead = s.kind === 'gate' ? 0.35 : 0;
    sign.position.set(s.x + Math.sin(turn) * ahead, HEIGHT, s.z + Math.cos(turn) * ahead);
    sign.rotation.y = turn;
    sign.renderOrder = 4;
    group.add(sign);
    return sign;
  });
  return {
    group,
    update(time, calm = false) {
      for (const look of looks.values()) look.update(calm ? 0 : time, 1);
      signs.forEach((sign, i) => {
        sign.position.y = calm ? HEIGHT : HEIGHT + Math.sin(time * 2.1 + i * 0.9) * 0.035;
      });
    },
    dispose() {
      group.removeFromParent();
      for (const look of looks.values()) look.dispose();
      geometry.dispose();
    },
  };
}
