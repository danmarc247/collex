import type { ActionName } from '../../../engine/input';
import { CURRENCY_NAMES } from '../../../sim/items';
export const hud = {
  standKeyHint: (key: string) =>
    `Firefox opens its own menu on Shift + right click. Hold ${key} instead of Shift to stand still.`,
  scrip: CURRENCY_NAMES.scrip.toUpperCase(),
  tape: CURRENCY_NAMES.tape.toUpperCase(),
  redactions: CURRENCY_NAMES.redactions.toUpperCase(),
  depth: 'DEPTH',
  hpAria: 'health',
  /** `key` gives the label of an action from the live bindings. Mouse gestures are fixed. */
  controlsStrip: (key: (action: ActionName) => string, move: string, primary: string, attack: string) => [
    `LMB${primary ? `/${primary}` : ''} move / attack`,
    `RMB${attack && attack !== 'LMB' && attack !== 'RMB' ? `/${attack}` : ''} or ${key('standGround')}+LMB stand and attack`,
    `${move} move`,
    `${key('dodge')} dodge`,
    `${key('interact')} interact`,
    `${key('stim')} stim`,
    `${key('inventory')} inventory`,
    `${key('camLeft')}/${key('camRight')} or MMB rotate`,
    'Wheel zoom',
    `${key('pause')} pause`,
  ],
} as const;

/** Lowered armor in the status chips, as the share that is lost. */
export const armorLost = (percent: number) => `ARMOR −${percent}%`;

export const levelUp = {
  label: 'Level up',
  gains: (hp: number, damagePct: number) => `+${hp} HP · +${damagePct}% damage`,
  level: (level: number) => `Level ${level}`,
  heading: 'New since you last looked',
  tag: 'NEW',
} as const;

export const controlsHelp = {
  leftButton: 'Left button',
  leftButtonUse: 'Move / attack target / interact',
  standAttackKeys: (stand: readonly string[]) =>
    ['Right button alone', ...stand.map((key) => `${key}+LMB`)].join(' / '),
  standAttack: 'Stand and attack',
  inventory: 'Character and inventory',
  skills: 'Skill loadout',
  localMap: 'Local map',
  worldMap: 'World overview',
  rotate: 'Rotate camera',
  middleDrag: 'Middle drag',
  wheel: 'Wheel',
  zoom: 'Zoom',
} as const;

export const actionCombat = {
  chain: 'Chain',
  surge: 'Surge',
  rupture: 'Rupture',
  blackout: 'Blackout',
  wreckage: 'Wreckage',
  backfire: 'Backfire',
  kills: 'Kill chain',
  props: 'Objects broken',
  trap: 'Hazard kills',
} as const;
