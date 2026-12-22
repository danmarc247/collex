const LANDMARK_HEIGHT_M = 3.2;

/** Landmarks so wide that at full height they would hide enemies behind them. */
const LOWER: Readonly<Record<string, number>> = {
  '/assets/landmarks/wet_room_chair.glb': 2.7,
};

/** Height in metres at which a landmark stands in the level. */
export const landmarkHeight = (glbPath: string): number => LOWER[glbPath] ?? LANDMARK_HEIGHT_M;
