/** How far away the picture is sharp. */
type Spot = { readonly x: number; readonly y: number; readonly z: number };

/** Height of the hero's chest above the ground, in metres. */
const CHEST = 0.9;

/** Distance from the camera to the hero, or to what the camera looks at closely. */
export function pictureFocus(
  camera: Spot,
  hero: { readonly x: number; readonly z: number },
  closeUp: Spot | null,
): number {
  const at = closeUp ?? { x: hero.x, y: CHEST, z: hero.z };
  return Math.hypot(camera.x - at.x, camera.y - at.y, camera.z - at.z);
}
