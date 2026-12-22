/** Title, pause and death screens. All keyboard operable; the first button takes focus on show.
 *
 * The parts are in `menus/`; this file keeps the import path and the exports.
 */

export { createDead } from './menus/dead';
export { createPause } from './menus/pause';
export { createTitle, isFreshOperativeSlot } from './menus/title';
