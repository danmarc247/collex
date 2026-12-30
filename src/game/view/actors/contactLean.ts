/** Rotate the horizontal contact into local pitch and roll. Only the upper rig leans. */
export function contactLean(
  pose: { x: number; z: number },
  dx: number,
  dz: number,
  yaw: number,
  amount: number,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const scale = amount / Math.max(1, Math.hypot(dx, dz));
  pose.x = (dx * s + dz * c) * scale;
  pose.z = (dz * s - dx * c) * scale;
}
