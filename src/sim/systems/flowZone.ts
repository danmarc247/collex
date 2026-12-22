/**
 * Zones of Sectors I to III: start, next floor, way out. The parts are in `flow/`, one folder per Sector;
 * this file keeps the import path. Sectors IV and V: `lateSectorFlow.ts`.
 */
export { getActiveFloorDescent } from './flow/activeDescent';
export { deploySector1Zone } from './flow/sector1/deploy';
export { attemptSector1Backtrack, descendSector1Floor } from './flow/sector1/descend';
export { extractSector1Zone } from './flow/sector1/extract';
export { getSector1FloorDescent, getSector1HudSnapshot, getSector1Progress } from './flow/sector1/status';
export { deploySector2Zone } from './flow/sector2/deploy';
export { attemptSector2Backtrack, descendSector2Floor } from './flow/sector2/descend';
export { extractSector2Zone } from './flow/sector2/extract';
export { getSector2FloorDescent, getSector2HudSnapshot, getSector2Progress } from './flow/sector2/status';
export { deploySector3Zone } from './flow/sector3/deploy';
export { attemptSector3Backtrack, descendSector3Floor } from './flow/sector3/descend';
export { extractSector3Zone } from './flow/sector3/extract';
export { getSector3FloorDescent, getSector3HudSnapshot, getSector3Progress } from './flow/sector3/status';
