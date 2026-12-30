/** First look of the camera: at the hero, and for a review jump from the side that shows what it is about. */
import type { CameraRig } from '../camera';
import type { Review } from '../contracts/reviews';

export async function openView(rig: CameraRig, at: { x: number; z: number }, review?: Review): Promise<void> {
  rig.snap(at.x, at.z);
  if (review) rig.rotate((await import('./reviewService')).turnForReview(review));
}
