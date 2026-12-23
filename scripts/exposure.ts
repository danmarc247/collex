/** Grade gallery metrics are percentages. Only the reference camera has an exposure budget. */
export function measureExposure(pixels: Uint8Array) {
  if (pixels.length === 0) throw new Error('Empty luminance sample');
  let sum = 0;
  let lo = 0;
  let hi = 0;
  for (const value of pixels) {
    sum += value;
    if (value <= 2) lo++;
    if (value >= 253) hi++;
  }
  return {
    mean: sum / pixels.length,
    crushed: (100 * lo) / pixels.length,
    clipped: (100 * hi) / pixels.length,
  };
}

export function referenceInBudget({ mean, crushed, clipped }: ReturnType<typeof measureExposure>) {
  return mean >= 90 && mean <= 160 && crushed < 2 && clipped < 1;
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) throw new Error('Provide the reference hero screenshot');
  const { default: sharp } = await import('sharp');
  const pixels = await sharp(file).removeAlpha().greyscale().raw().toBuffer();
  const metrics = measureExposure(pixels);
  const pass = referenceInBudget(metrics);
  console.log(JSON.stringify({ file, ...metrics, pass }));
  if (!pass) process.exitCode = 1;
}
