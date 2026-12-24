export type Point = { x: number; z: number };
export interface Route {
  home: Point;
  walk: Point[];
  rest: Point;
  station: Point & { kind: string };
}
// Outpost order follows HUB_DEFS. Coordinates are metres on each hex grid.
const anchors = [
  // A few steps away from the operators, who stand to the left of these stations (view/level/stations).
  [
    [16.5, 14],
    [29, 27],
    [9, 15.5],
  ],
  [
    [10, 5],
    [10, 25],
    [44, 5],
  ],
  [
    [7, 15],
    [24, 29],
    [26, 5],
  ],
  [
    [14, 6],
    [14, 26],
    [43, 6],
  ],
  [
    [15, 11],
    [24, 29],
    [5, 17],
  ],
] as const;
export function operatorRoutes(level: { depth: number; stations: readonly (Point & { kind: string })[] }) {
  const [pell, solis, kroll] = anchors[Math.abs(level.depth) % anchors.length] ?? anchors[0];
  function route(
    kind: string,
    [x, z]: readonly [number, number],
    dx: number,
    dz: number,
    via = false,
  ): Route {
    const home = { x, z };
    const end = { x: x + dx, z: z + dz };
    const station = level.stations.find((s) => s.kind === kind) ?? { x, z, kind };
    return {
      home,
      station,
      walk: via ? [{ x: x + dx / 2, z: z + dz / 2 }, end] : [end],
      rest: via ? end : { x: x + dx * 0.6, z: z + dz * 0.6 },
    };
  }
  return {
    quartermaster: pell === anchors[1][0] ? route('merchant', pell, 0, 5) : route('merchant', pell, 5, 0),
    optics_tech: route('gaffer', solis, 0, -5, true),
    telemetry_archivist: route('supervisor', kroll, 4, 0),
  };
}
