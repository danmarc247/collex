/** The bar at the lower left of the large map that says how far 5, 10 or 25 metres are. */
export function drawScaleBar(g: CanvasRenderingContext2D, ppm: number, size: number): void {
  const barM = ppm * 10 > 120 ? 5 : ppm * 10 > 40 ? 10 : 25;
  const barPx = barM * ppm;
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.moveTo(12, size - 14);
  g.lineTo(12 + barPx, size - 14);
  g.moveTo(12.5, size - 18);
  g.lineTo(12.5, size - 10);
  g.moveTo(12 + barPx - 0.5, size - 18);
  g.lineTo(12 + barPx - 0.5, size - 10);
  g.stroke();
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillText(`${barM} M`, 16 + barPx, size - 9);
}
