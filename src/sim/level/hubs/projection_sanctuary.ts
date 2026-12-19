import { Surface } from '../schema';
import type { HubDef } from './types';

/**
 * Outpost I — Projection Sanctuary (48 x 36).
 * Round central rotunda with consoles on a ring, flooded cyan light-river channels,
 * four cardinal arms, and the Warp Gate at the end of the long eastern projection causeway.
 * Grounded in style-refs ref-15 and ref-16.
 */
export const PROJECTION_SANCTUARY: HubDef = {
  id: 'projection_sanctuary',
  installment: 1,
  label: 'OUTPOST I // PROJECTION SANCTUARY',
  map: [
    '################################################', // 0
    '###################..........###################', // 1
    '###################.T..~~..T.###################', // 2
    '###################....4.....###################', // 3
    '###################....~~....###################', // 4
    '###################.m..~~..m.###################', // 5
    '###################....~~....###################', // 6
    '################.......~~.......################', // 7
    '##############.........~~.........##############', // 8
    '############...m.......~~.......m...############', // 9
    '###########...1.......~~~~.......T...###########', // 10
    '##########..........~~....~~..........##########', // 11
    '#########..........~........~..........#########', // 12
    '#########....m....~..........~....m....#########', // 13
    '#.................~..........~.................#', // 14
    '#..T.............~............~..............T.#', // 15
    '#.......m.......~..............~...............#', // 16
    '#...3..~~~~~~~~~.......@........~~~~~~~~~~~~7..#', // 17
    '#.......m.......~..............~...............#', // 18
    '#..T.............~............~..............T.#', // 19
    '#.................~..........~.................#', // 20
    '#########....m....~..........~....m....#########', // 21
    '#########..........~........~..........#########', // 22
    '##########..........~~....~~..........##########', // 23
    '###########...T.......~~~~.......m...###########', // 24
    '############..5........~~......6....############', // 25
    '##############.........~~.........##############', // 26
    '################.......~~.......################', // 27
    '###################....~~....###################', // 28
    '###################.m..~~..m.###################', // 29
    '###################....~~....###################', // 30
    '###################....~~....###################', // 31
    '###################....2.....###################', // 32
    '###################.T......T.###################', // 33
    '###################..........###################', // 34
    '################################################', // 35
  ],
  rooms: [
    { x: 10, y: 8, w: 28, h: 19, kind: 'start', zone: 'vault', anchor: true },
    { x: 19, y: 1, w: 10, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 1, y: 14, w: 10, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 19, y: 28, w: 10, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 37, y: 14, w: 10, h: 7, kind: 'vendor', zone: 'flooded', anchor: true },
  ],
  links: [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
  ],
  palette: ['cyan', 'magenta', 'ultraviolet', 'coldWhite'],
  lights: [
    // Central rotunda projection ring (cyan & magenta light-river glow)
    ['sign', 23, 17, 'cyan', 'pulse', 0],
    ['crt', 18, 13, 'cyan', 'steady', 0],
    ['crt', 28, 13, 'magenta', 'steady', 0],
    ['crt', 18, 21, 'magenta', 'steady', 0],
    ['crt', 28, 21, 'cyan', 'steady', 0],
    ['sign', 23, 10, 'ultraviolet', 'steady', 0],
    ['sign', 23, 24, 'ultraviolet', 'steady', 0],
    // North arm (vending 4)
    ['sign', 23, 4, 'cyan', 'steady', 0],
    // North-west rotunda (merchant 1)
    ['crt', 15, 10, 'magenta', 'steady', 1],
    // West arm (supervisor 3)
    ['sign', 6, 17, 'ultraviolet', 'pulse', 1],
    // South-west rotunda (proptable 5)
    ['crt', 15, 25, 'cyan', 'steady', 1],
    // South arm (gaffer 2)
    ['sign', 23, 31, 'magenta', 'steady', 2],
    // South-east rotunda (dubbing 6)
    ['crt', 30, 25, 'ultraviolet', 'steady', 3],
    // East projection causeway (gate 7)
    ['sign', 37, 17, 'cyan', 'pulse', 3],
    ['flood', 42, 17, 'cyan', 'steady', 3],
  ],
  floor: {
    default: Surface.CONCRETE,
  },
  stationRot: {
    merchant: 1,
    gaffer: 2,
    supervisor: 1,
    vending: 0,
    proptable: 1,
    dubbing: 3,
    gate: 3,
  },
};
