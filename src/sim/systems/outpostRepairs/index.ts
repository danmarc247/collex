/**
 * Outpost repairs: a finished replay earns one, and the player chooses which broken detail it restores.
 * Nothing here costs anything, runs down or knows the time of day.
 */
export { type ObservedRepair, readRepair, repairDistance, repairStep } from './repair';
export { REPAIR_REACH, REPAIR_SITES, type RepairSite, type RepairSiteId } from './sites';
export { applyRepairs, type OutpostRepairs, OutpostRepairsSchema, repairsToSave } from './state';
