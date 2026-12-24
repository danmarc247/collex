import type { SectorTheme } from '../../shared/worldVocab';
import type { LevelLight, PropKind, Zone } from './schema';
import { Surface } from './schema';
import type { PaletteName, SurfaceId } from './tuning';

/**
 * Hand-set anchor rooms, stamped into generated sectors. Each row is the room interior (the
 * generator adds the outer walls). Corridors may cut through a template; where they do, the
 * template's walls and solid props on the corridor cells are left out.
 *
 * Legend:
 *   .  floor in the template surface      #  wall
 *   ~  flooded floor   =  grate   ,  asphalt   _  plywood   -  linoleum   :  concrete
 *   e  enemy spawn mark (kind from the theme)   E  elite spawn mark
 *   1-4  light, from the template's `lights` list (stands on floor in the template surface)
 *   props: c crate, b barrel, R barrel_red, d dumpster, v vending, T telescreen, P pipe,
 *     o cable_spool, p plywood_flat, s scaffold, L locker, t table, h chair, O office_chair,
 *     f floodlight_stand, K camera_post, r rubble, a ac_unit, m terminal, k cart, B booth
 * Rules for authors: the centre cell is floor; every floor cell connects to the centre.
 */

export interface TemplateLight {
  kind: LevelLight['kind'];
  color: PaletteName;
  flicker: LevelLight['flicker'];
}

export interface AnchorTemplate {
  name: string;
  zone: Zone;
  surface: SurfaceId;
  rows: readonly string[];
  lights: readonly TemplateLight[];
}

export const PROP_CHARS: Record<string, PropKind> = {
  c: 'crate',
  b: 'barrel',
  R: 'barrel_red',
  d: 'dumpster',
  v: 'vending',
  T: 'telescreen',
  P: 'pipe',
  o: 'cable_spool',
  p: 'plywood_flat',
  s: 'scaffold',
  L: 'locker',
  t: 'table',
  h: 'chair',
  O: 'office_chair',
  f: 'floodlight_stand',
  K: 'camera_post',
  r: 'rubble',
  a: 'ac_unit',
  m: 'terminal',
  k: 'cart',
  B: 'booth',
};

export const SURFACE_CHARS: Record<string, SurfaceId> = {
  '~': Surface.FLOODED,
  '=': Surface.GRATE,
  ',': Surface.ASPHALT,
  _: Surface.PLYWOOD,
  '-': Surface.LINOLEUM,
  ':': Surface.CONCRETE,
};

const TENEMENT: AnchorTemplate[] = [
  {
    // Everything an enforcer could want, left unattended, with a glowing red barrel for good measure.
    name: 'convenient armoury',
    zone: 'tenement',
    surface: Surface.CONCRETE,
    rows: [
      'LLL.T..LLL',
      '..........',
      '.c..1...c.',
      '.cR.....c.',
      '....ee....',
      '...e..e...',
      '.cc.....2.',
      'Rc......cc',
    ],
    lights: [
      { kind: 'sign', color: 'magenta', flicker: 'dying' },
      { kind: 'emergency', color: 'crimson', flicker: 'pulse' },
    ],
  },
  {
    name: 'laundry court',
    zone: 'alley',
    surface: Surface.ASPHALT,
    rows: [
      'd..o...o..d',
      '...........',
      '.~~....b1..',
      '.~~~.e.....',
      '....eEe....',
      '.....e..~~.',
      '..2.....~~.',
      'r.........a',
      'dd..o...rdd',
    ],
    lights: [
      { kind: 'barrel_fire', color: 'sodium', flicker: 'pulse' },
      { kind: 'sodium', color: 'sodium', flicker: 'buzz' },
    ],
  },
  {
    name: 'checkpoint',
    zone: 'street',
    surface: Surface.ASPHALT,
    rows: [
      'K.p.....p.K',
      '...........',
      'cc..1..2.cc',
      '...........',
      'pp..B.m..pp',
      '...........',
      '...e...e...',
      '..e.eEe.e..',
      'K.........K',
    ],
    lights: [
      { kind: 'flood', color: 'coldWhite', flicker: 'steady' },
      { kind: 'sign', color: 'cyan', flicker: 'buzz' },
    ],
  },
  {
    name: 'approved uprising broadcast',
    zone: 'tenement',
    surface: Surface.LINOLEUM,
    rows: [
      'T..T..T..T',
      '..........',
      'hh.1..2.hh',
      '..........',
      '.h.eEe..h.',
      '...e.e....',
      '.t......t.',
      'Oh......hO',
    ],
    lights: [
      { kind: 'crt', color: 'cyan', flicker: 'buzz' },
      { kind: 'crt', color: 'ultraviolet', flicker: 'strobe' },
    ],
  },
];

const FOUNDRY: AnchorTemplate[] = [
  {
    name: 'crucible hall',
    zone: 'foundry',
    surface: Surface.GRATE,
    rows: [
      'PPP..........PPP',
      'P..............P',
      '..f....1.....f..',
      '.....R...R......',
      '...R...::...R...',
      '......:::.......',
      '..2..e:::e...3..',
      '...R..eEe...R...',
      '.....R.e.R......',
      '..f..........f..',
      'P..............P',
      'PPP..oo..oo..PPP',
    ],
    lights: [
      { kind: 'flood', color: 'sodium', flicker: 'steady' },
      { kind: 'emergency', color: 'crimson', flicker: 'pulse' },
      { kind: 'sodium', color: 'sodium', flicker: 'buzz' },
    ],
  },
  {
    name: 'pump room',
    zone: 'flooded',
    surface: Surface.FLOODED,
    rows: [
      'PP==PP==PP',
      '..........',
      '.==.1..==.',
      '.==e..e==.',
      '....eE....',
      '.==.e..==.',
      '.==..2.==.',
      'b........b',
    ],
    lights: [
      { kind: 'emergency', color: 'crimson', flicker: 'dying' },
      { kind: 'sodium', color: 'sodium', flicker: 'steady' },
    ],
  },
  {
    name: 'deposit vault',
    zone: 'vault',
    surface: Surface.CONCRETE,
    rows: [
      'LLLLL..LLLLL',
      'K..........K',
      '..m..1..m...',
      '.cc......cc.',
      '....e..e....',
      '.....eE.....',
      '.cR..e...cR.',
      '..........2.',
      'cc.LLLLLL.cc',
    ],
    lights: [
      { kind: 'tube', color: 'coldWhite', flicker: 'buzz' },
      { kind: 'emergency', color: 'crimson', flicker: 'steady' },
    ],
  },
];

const STACKS: AnchorTemplate[] = [
  {
    // The staging starts to show.
    name: 'rehearsal floor',
    zone: 'shaft',
    surface: Surface.PLYWOOD,
    rows: [
      'pp.ssss..pp',
      'f.........f',
      '....1..2...',
      '.p.......p.',
      '...e.E.e...',
      '....e.e....',
      '.K.......K.',
      'f..c.3.c..f',
    ],
    lights: [
      { kind: 'flood', color: 'coldWhite', flicker: 'steady' },
      { kind: 'flood', color: 'magenta', flicker: 'pulse' },
      { kind: 'sign', color: 'ultraviolet', flicker: 'buzz' },
    ],
  },
  {
    name: 'continuity archive',
    zone: 'vault',
    surface: Surface.LINOLEUM,
    rows: [
      'LL.L.LL.L.L',
      '...........',
      '.mO..1..Om.',
      '...........',
      '.L..eEe..L.',
      '.L..e.e..L.',
      '.....2.....',
      'cc.......cR',
    ],
    lights: [
      { kind: 'tube', color: 'coldWhite', flicker: 'dying' },
      { kind: 'crt', color: 'cyan', flicker: 'steady' },
    ],
  },
  {
    name: 'prop store',
    zone: 'shaft',
    surface: Surface.CONCRETE,
    rows: [
      'ccc.pp.ccc',
      'c........c',
      '..R..1..R.',
      '.p......p.',
      '...eEe....',
      '....e.e...',
      '.k..2...k.',
      'cc.RccR.cc',
    ],
    lights: [
      { kind: 'sign', color: 'magenta', flicker: 'steady' },
      { kind: 'tube', color: 'coldWhite', flicker: 'buzz' },
    ],
  },
];

/** Anchor templates per sector theme. Stacks borrow from the other themes too. */
export const ANCHORS: Record<SectorTheme, readonly AnchorTemplate[]> = {
  tenement: TENEMENT,
  foundry: FOUNDRY,
  stacks: [...STACKS, ...TENEMENT.slice(0, 2), ...FOUNDRY.slice(1)],
};

export const templateSize = (t: AnchorTemplate) => ({ w: t.rows[0]?.length ?? 0, h: t.rows.length });
