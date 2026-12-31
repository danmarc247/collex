/** Keep the foreground at display rate. Only thin out distant locomotion.
 * Start on crowd size, before a missed frame. Release slowly to avoid oscillation.
 */
export class CrowdPressure {
  private hold = 0;
  private slow = 0;
  update(visible: number, dt: number) {
    if (dt <= 0 || dt > 0.1) return false;
    this.slow = Math.min(0.2, Math.max(0, this.slow + (dt > 0.0175 ? dt : -dt * 0.25)));
    if (visible >= 18 || (visible >= 10 && this.slow >= 0.045)) this.hold = 0.6;
    else this.hold = Math.max(0, this.hold - dt);
    return this.hold > 0;
  }
}
