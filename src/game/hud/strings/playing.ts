import { CURRENCY_NAMES } from '../../../sim/items';
export const hud = {
  standKeyHint: (key: string) =>
    `Firefox opens its own menu on Shift + right click. Hold ${key} instead of Shift to stand still.`,
  stims: 'STIMS',
  streak: 'STREAK',
  scrip: CURRENCY_NAMES.scrip.toUpperCase(),
  tape: CURRENCY_NAMES.tape.toUpperCase(),
  redactions: CURRENCY_NAMES.redactions.toUpperCase(),
  depth: 'DEPTH',
  hpAria: 'health',
  controlsStrip: [
    'LMB move / attack',
    'RMB or Shift+LMB attack',
    'WASD move',
    'Space dodge',
    'F interact',
    'Q stim',
    'I inventory',
    'Z/X or MMB rotate',
    'Wheel zoom',
    'Esc pause',
  ],
} as const;

/** Lowered armor in the status chips, as the share that is lost. */
export const armorLost = (percent: number) => `ARMOR −${percent}%`;

export const levelUp = {
  label: 'Level up',
  level: (level: number) => `Level ${level}`,
  heading: 'New since you last looked',
  tag: 'NEW',
} as const;

export const controlsHelp = {
  leftButton: 'Left button',
  leftButtonUse: 'Move / attack target / interact',
  standAttackKeys: 'Right button alone / Shift+LMB',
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
