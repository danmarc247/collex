import { Surface } from '../schema';
import type { HubDef } from './types';

/**
 * Outpost V — Collapse Sanctuary (48 x 36).
 * The Projection Sanctuary plan, fractured: northern arm caved in and sealed off,
 * flooded fissures and rubble across the rotunda, emergency crimson lighting throughout,
 * with all seven stations relocated to surviving wings and reachable on foot.
 */
export const HUB_COLLAPSE: HubDef = {
  id: 'hub_collapse',
  installment: 5,
  label: 'OUTPOST V // COLLAPSE SANCTUARY',
  map: [
    '################################################', // 0
    '################################################', // 1
    '################################################', // 2
    '################################################', // 3
    '################################################', // 4
    '################################################', // 5
    '################################################', // 6
    '################################################', // 7
    '################..r..####..r..##################', // 8
    '##############..r.~~~####~~~.r..################', // 9
    '############...r..~~~~~~~~~~..r....#############', // 10
    '###########...1....~~~~~~~~....4....############', // 11
    '##########...r....~~~====~~~....r....###########', // 12
    '#########....o...~~~======~~~...o.....##########', // 13
    '#....r..........~~~========~~~....r............#', // 14
    '#..T....r......~~~==========~~~..........r...T.#', // 15
    '#.......o.....~~~============~~~...............#', // 16
    '#...3..=======~~~============~~~====~~~~~~~~7..#', // 17
    '#.......r.....~~~=====@======~~~.....o.........#', // 18
    '#..T..........~~~============~~~.............T.#', // 19
    '#....o..r......~~~==========~~~....r...........#', // 20
    '#########....r...~~~======~~~...r.....##########', // 21
    '#########.........~~~====~~~..........##########', // 22
    '##########...o.....~~~~~~~~.....o....###########', // 23
    '###########...r.....~~~~~~......r....###########', // 24
    '############..5.......~~.......6....############', // 25
    '##############..r.....~~.....r....##############', // 26
    '################......~~........################', // 27
    '###################.r.~~.o...###################', // 28
    '###################...~~.....###################', // 29
    '###################.o.~~.r...###################', // 30
    '###################...~~.....###################', // 31
    '###################....2.....###################', // 32
    '###################.r......r.###################', // 33
    '###################..........###################', // 34
    '################################################', // 35
  ],
  rooms: [
    { x: 10, y: 10, w: 28, h: 17, kind: 'start', zone: 'flooded', anchor: true },
    { x: 1, y: 14, w: 10, h: 7, kind: 'vendor', zone: 'shaft', anchor: true },
    { x: 19, y: 28, w: 10, h: 7, kind: 'vendor', zone: 'flooded', anchor: true },
    { x: 37, y: 14, w: 10, h: 7, kind: 'vendor', zone: 'shaft', anchor: true },
  ],
  links: [
    [0, 1],
    [0, 2],
    [0, 3],
  ],
  palette: ['crimson', 'coldWhite', 'sodium'],
  lights: [
    // Fractured central rotunda (emergency crimson + stark white)
    ['emergency', 23, 17, 'crimson', 'pulse', 0],
    ['flood', 19, 15, 'coldWhite', 'dying', 0],
    ['flood', 27, 19, 'coldWhite', 'buzz', 0],
    ['emergency', 23, 12, 'crimson', 'strobe', 0],
    // North-west (merchant 1) & North-east (vending 4)
    ['emergency', 16, 11, 'crimson', 'pulse', 1],
    ['emergency', 30, 11, 'crimson', 'pulse', 3],
    // West arm (supervisor 3)
    ['emergency', 6, 17, 'crimson', 'steady', 1],
    ['sodium', 10, 17, 'sodium', 'buzz', 1],
    // South-west (proptable 5) & South-east (dubbing 6)
    ['emergency', 16, 25, 'crimson', 'steady', 1],
    ['emergency', 30, 25, 'crimson', 'steady', 3],
    // South arm (gaffer 2)
    ['emergency', 23, 30, 'crimson', 'pulse', 2],
    // East causeway (gate 7)
    ['emergency', 39, 17, 'crimson', 'pulse', 3],
    ['flood', 42, 17, 'coldWhite', 'steady', 3],
  ],
  floor: {
    default: Surface.CONCRETE,
  },
  stationRot: {
    merchant: 1,
    gaffer: 2,
    supervisor: 1,
    vending: 3,
    proptable: 1,
    dubbing: 3,
    gate: 3,
  },
};
