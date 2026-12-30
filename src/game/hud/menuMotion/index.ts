/** How menus move (spec menu-motion): the only module a menu needs. */
export { type Spot, spotOf, switchTab, travel } from './mark';
export { enterPanel, leavePanel } from './panel';
export { arrive, menuMotionStarted } from './play';
export { beginChange, type ChangeRules } from './swap';
export { MENU_MOTION } from './tokens';
export { createLiveValue, tint, tintChanges } from './value';
