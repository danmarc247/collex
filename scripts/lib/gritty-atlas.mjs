// ---------------------------------------------------------------------------
// Gritty Brutalist Material Library (MOOD.md + DESIGN.md + Collex-2hx)
// ---------------------------------------------------------------------------
export const SURFACE_PALETTE = {
  voidSoot: { baseHex: '#050608', altHex: '#0D0E12', rough: 0.9, metal: 0.04, pattern: 'soot' },
  charredObsidian: { baseHex: '#0B0C0F', altHex: '#17191E', rough: 0.84, metal: 0.14, pattern: 'soot' },
  rubberGrime: { baseHex: '#111216', altHex: '#1C1E24', rough: 0.88, metal: 0.04, pattern: 'weave' },
  wetConcrete: { baseHex: '#2A2E33', altHex: '#1B1E22', rough: 0.86, metal: 0.05, pattern: 'concrete' },
  weatheredConcrete: { baseHex: '#484C52', altHex: '#2D3035', rough: 0.82, metal: 0.06, pattern: 'concrete' },
  oxidizedIron: { baseHex: '#27292E', altHex: '#5C2C19', rough: 0.68, metal: 0.58, pattern: 'rust' },
  scarredSteel: { baseHex: '#5B616B', altHex: '#2C2F36', rough: 0.44, metal: 0.78, pattern: 'brushed' },
  tarnishedTitanium: { baseHex: '#7A8089', altHex: '#3A3E45', rough: 0.36, metal: 0.84, pattern: 'brushed' },
  weatheredZinc: { baseHex: '#8D9299', altHex: '#484C52', rough: 0.38, metal: 0.78, pattern: 'brushed' },
  corrodedOchre: { baseHex: '#9A7638', altHex: '#45594E', rough: 0.52, metal: 0.66, pattern: 'verdigris' },
  corrodedCopper: { baseHex: '#824628', altHex: '#3E5A50', rough: 0.56, metal: 0.62, pattern: 'verdigris' },
  burntRust: { baseHex: '#5E2A17', altHex: '#2B1610', rough: 0.78, metal: 0.34, pattern: 'rust' },
  bonePorcelain: { baseHex: '#CBC5B8', altHex: '#6E685D', rough: 0.42, metal: 0.04, pattern: 'craze' },
  chalkAsh: { baseHex: '#B8B4AA', altHex: '#6E6B64', rough: 0.78, metal: 0.04, pattern: 'concrete' },
  bakeliteGrime: { baseHex: '#968E7B', altHex: '#4A4338', rough: 0.76, metal: 0.08, pattern: 'concrete' },
  sackcloth: { baseHex: '#888276', altHex: '#4D4941', rough: 0.9, metal: 0.02, pattern: 'weave' },
  prussianSteel: { baseHex: '#182538', altHex: '#343A42', rough: 0.6, metal: 0.54, pattern: 'rust' },
  prussianCoat: { baseHex: '#141C29', altHex: '#0A0D14', rough: 0.84, metal: 0.08, pattern: 'weave' },
  verdigrisIron: { baseHex: '#25423E', altHex: '#162422', rough: 0.66, metal: 0.46, pattern: 'verdigris' },
  basaltPlum: { baseHex: '#28202F', altHex: '#141018', rough: 0.74, metal: 0.3, pattern: 'concrete' },
  ashFlesh: { baseHex: '#9B857D', altHex: '#685650', rough: 0.74, metal: 0.03, pattern: 'organic' },
  visceralSinew: { baseHex: '#682825', altHex: '#3A1312', rough: 0.48, metal: 0.04, pattern: 'organic' },
  oxbloodCloth: { baseHex: '#4F141E', altHex: '#1E080C', rough: 0.86, metal: 0.04, pattern: 'weave' },
  tarnishedPewter: { baseHex: '#8E9392', altHex: '#4A4E4E', rough: 0.32, metal: 0.72, pattern: 'brushed' },
  ironKelp: { baseHex: '#18221A', altHex: '#0D120E', rough: 0.86, metal: 0.06, pattern: 'organic' },
  darkGlass: { baseHex: '#0B1418', altHex: '#162830', rough: 0.12, metal: 0.32, pattern: 'soot' },
};

export const OPTIC_PALETTE = {
  emCrimson: {
    baseHex: '#FF2442',
    emissiveHex: '#FF2442',
    strength: 1.55,
    rough: 0.24,
    metal: 0.1,
    pattern: 'solid',
  },
  emCyan: {
    baseHex: '#18E0D0',
    emissiveHex: '#18E0D0',
    strength: 1.4,
    rough: 0.24,
    metal: 0.1,
    pattern: 'solid',
  },
  emAmber: {
    baseHex: '#E09030',
    emissiveHex: '#E09030',
    strength: 1.35,
    rough: 0.26,
    metal: 0.1,
    pattern: 'solid',
  },
  emIce: {
    baseHex: '#D0D6DF',
    emissiveHex: '#D0D6DF',
    strength: 1.25,
    rough: 0.22,
    metal: 0.08,
    pattern: 'solid',
  },
  emUv: {
    baseHex: '#8A68CC',
    emissiveHex: '#8A68CC',
    strength: 1.25,
    rough: 0.26,
    metal: 0.08,
    pattern: 'solid',
  },
  crtMonitor: {
    baseHex: '#081214',
    emissiveHex: '#18E0D0',
    strength: 1.35,
    rough: 0.12,
    metal: 0.2,
    pattern: 'crt',
  },
  driedBloodCord: {
    baseHex: '#6E0E1C',
    emissiveHex: '#3A060D',
    strength: 0.55,
    rough: 0.52,
    metal: 0.04,
    pattern: 'weave',
  },
};

/** Remaps a geometry's UVs cleanly into a sub-cell of an atlas grid without out-of-cell bleed. */
export function remapUvToCell(geo, col, row, cols, rows, margin = 0.14) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const spanU = maxU - minU;
  const spanV = maxV - minV;
  const u0 = (col + margin) / cols;
  const u1 = (col + 1 - margin) / cols;
  const v0 = (row + margin) / rows;
  const v1 = (row + 1 - margin) / rows;

  for (let i = 0; i < uv.count; i++) {
    const nu = spanU > 1e-5 ? (uv.getX(i) - minU) / spanU : 0.5;
    const nv = spanV > 1e-5 ? (uv.getY(i) - minV) / spanV : 0.5;
    uv.setXY(i, u0 + nu * (u1 - u0), v0 + nv * (v1 - v0));
  }
  uv.needsUpdate = true;
}
