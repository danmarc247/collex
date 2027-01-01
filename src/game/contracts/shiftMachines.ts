import { HEX_APOTHEM, hexToWorld } from '../../sim/core';

// Floor cell beside the wall and the edge of that cell, in sector order.
type Mount = readonly [col: number, row: number, edge: 3 | 4 | 5];
export const machines = [
  {
    name: 'reader',
    sites: [
      [17, 7, 4],
      [42, 14, 4],
      [16, 27, 3],
    ],
  },
  {
    name: 'press',
    sites: [
      [28, 10, 4],
      [10, 1, 4],
      [22, 24, 4],
    ],
  },
  {
    name: 'lens',
    sites: [
      [27, 11, 4],
      [3, 17, 3],
      [48, 3, 5],
    ],
  },
  {
    name: 'scanner',
    sites: [
      [26, 11, 4],
      [9, 2, 4],
      [26, 25, 4],
    ],
  },
  {
    name: 'gauge',
    sites: [
      [10, 12, 4],
      [38, 14, 5],
      [10, 23, 3],
    ],
  },
] as const satisfies readonly { name: string; sites: readonly Mount[] }[];

export function mounts(depth: number) {
  const machine = machines[Math.abs(depth) % machines.length];
  if (!machine) throw Error('Missing outpost');
  return machine.sites.map(([col, row, edge]) => {
    const floor = hexToWorld(col, row);
    const yaw = ((4.5 - edge) * Math.PI) / 3;
    return {
      x: floor.x - Math.sin(yaw) * HEX_APOTHEM,
      z: floor.z - Math.cos(yaw) * HEX_APOTHEM,
      yaw,
      name: machine.name,
    };
  });
}
