import { debugViewAvailable } from './debugAccess';
import { airReviews } from './reviewsAir';
import { arsenalReviews } from './reviewsArsenal';
import { breakupReviews } from './reviewsBreakup';
import { characterReviews } from './reviewsCharacter';
import { combatReviews } from './reviewsCombat';
import { comfortReviews } from './reviewsComfort';
import { crossfadeReviews } from './reviewsCrossfade';
import { deviceReviews } from './reviewsDevices';
import { allBossReviews } from './reviewsEntrance';
import { figureReviews } from './reviewsFigures';
import { gritReviews } from './reviewsGrit';
import { hazardReviews } from './reviewsHazards';
import { heroReviews } from './reviewsHero';
import { inkReviews } from './reviewsInk';
import { landmarkReviews } from './reviewsLandmarks';
import { lightReviews } from './reviewsLight';
import { lowWallReviews } from './reviewsLowWalls';
import { mediaReviews } from './reviewsMedia';
import { motionReviews } from './reviewsMotion';
import { motionCastReviews } from './reviewsMotionCast';
import { objectReviews } from './reviewsObjects';
import { openingReviews } from './reviewsOpening';
import { operatorReviews } from './reviewsOperators';
import { patternReviews } from './reviewsPatterns';
import { pictureReviews } from './reviewsPictures';
import { rankReviews } from './reviewsRanks';
import { reactionReviews } from './reviewsReactions';
import { screenReviews } from './reviewsScreens';
import { serviceReviews } from './reviewsService';
import { streakReviews } from './reviewsStreak';
import { surfaceReviews } from './reviewsSurfaces';
import { towerReviews } from './reviewsTowers';
import { traceReviews } from './reviewsTraces';
import { uncannyReviews } from './reviewsUncanny';
import { wearReviews } from './reviewsWear';
import { zoneReviews } from './reviewsZones';

/** Only ready checks awaiting a decision belong here. IDs double as stable review links. */
export const reviews = [
  ...combatReviews,
  ...streakReviews,
  ...surfaceReviews,
  ...airReviews,
  ...wearReviews,
  ...towerReviews,
  ...lowWallReviews,
  ...traceReviews,
  ...gritReviews,
  ...figureReviews,
  ...heroReviews,
  ...arsenalReviews,
  ...rankReviews,
  ...uncannyReviews,
  ...allBossReviews,
  ...objectReviews,
  ...landmarkReviews,
  ...breakupReviews,
  ...crossfadeReviews,
  ...reactionReviews,
  ...motionReviews,
  ...motionCastReviews,
  ...inkReviews,
  ...lightReviews,
  ...mediaReviews,
  ...patternReviews,
  ...pictureReviews,
  ...screenReviews,
  ...serviceReviews,
  ...deviceReviews,
  ...openingReviews,
  ...hazardReviews,
  ...characterReviews,
  ...operatorReviews,
  ...zoneReviews,
  ...comfortReviews,
] as const;
export type Review = (typeof reviews)[number];
export function resolveReview(search: string) {
  if (!debugViewAvailable(search)) return;
  const id = new URLSearchParams(search).get('review');
  return reviews.find((r) => r.id === id);
}
// Fixed for this document. Changing history cannot switch persistence on during a review.
export const activeReview = resolveReview(globalThis.location?.search ?? '');
