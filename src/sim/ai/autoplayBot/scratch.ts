/**
 * One shared point for `hexToWorld`. All parts of the bot must use this same object: in explore mode
 * the aim is read from it after steering has written the next waypoint into it.
 */

export const tmpWorld = { x: 0, z: 0 };
