/**
 * D3.js (`d3@7`) Combat Telemetry Radar + Articulated 3D-Projected K-04 Avatar Viewport
 * for the Inventory & Character Screen.
 *
 * Renders:
 *  1. Interactive drag-to-rotate articulated K-04 biomechanical skeleton (16 joints +
 *     spherical helmet dome + crimson pauldron + weapon silhouette + rarity-colored slot nodes).
 *  2. D3 6-axis Radial Combat Telemetry Chart (DMG / CRIT / SPD / ARMOR / HP / UTILITY)
 *     with concentric hex-grid rings and live normalized stat polygon.
 */
import * as d3 from 'd3';
import { markUsed } from '../../engine/libraryRegistry';
import type { HudState } from './state';

const TIER_HEX: Record<number, string> = {
  1: '#e8e8e8',
  2: '#36d96a',
  3: '#3b8cff',
  4: '#b455ff',
  5: '#ff8a1f',
  6: '#ff2442',
};

interface Joint3D {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly slot?: keyof HudState['equipped'];
}

// Articulated neutral combat-ready posture (world-space metres, Y up).
const JOINTS: readonly Joint3D[] = [
  { id: 'head', x: 0, y: 1.66, z: 0.03, slot: 'head' },
  { id: 'neck', x: 0, y: 1.46, z: 0 },
  { id: 'chest', x: 0, y: 1.24, z: 0.02, slot: 'chest' },
  { id: 'pelvis', x: 0, y: 0.94, z: 0 },
  { id: 'shL', x: -0.22, y: 1.4, z: 0 },
  { id: 'elL', x: -0.32, y: 1.12, z: 0.08 },
  { id: 'wrL', x: -0.26, y: 0.92, z: 0.22, slot: 'gloves' },
  { id: 'shR', x: 0.22, y: 1.4, z: 0 },
  { id: 'elR', x: 0.34, y: 1.14, z: 0.05 },
  { id: 'wrR', x: 0.38, y: 0.96, z: 0.28, slot: 'weapon' },
  { id: 'hpL', x: -0.11, y: 0.9, z: 0 },
  { id: 'knL', x: -0.14, y: 0.48, z: 0.06 },
  { id: 'anL', x: -0.15, y: 0.06, z: 0, slot: 'boots' },
  { id: 'hpR', x: 0.11, y: 0.9, z: 0 },
  { id: 'knR', x: 0.14, y: 0.48, z: -0.04 },
  { id: 'anR', x: 0.15, y: 0.06, z: -0.06, slot: 'lanyard' },
];

const BONES: readonly [string, string][] = [
  ['head', 'neck'],
  ['neck', 'chest'],
  ['chest', 'pelvis'],
  ['neck', 'shL'],
  ['shL', 'elL'],
  ['elL', 'wrL'],
  ['neck', 'shR'],
  ['shR', 'elR'],
  ['elR', 'wrR'],
  ['pelvis', 'hpL'],
  ['hpL', 'knL'],
  ['knL', 'anL'],
  ['pelvis', 'hpR'],
  ['hpR', 'knR'],
  ['knR', 'anR'],
];

export interface InventoryViz {
  readonly el: HTMLElement;
  update(s: HudState): void;
}

export function createInventoryViz(): InventoryViz {
  markUsed('d3');
  const el = document.createElement('div');
  el.className = 'inv-viz';

  const avatarWrap = document.createElement('div');
  avatarWrap.className = 'inv-avatar-box';
  const radarWrap = document.createElement('div');
  radarWrap.className = 'inv-radar-box';
  el.append(avatarWrap, radarWrap);

  // 1. Articulated K-04 Avatar Rig (interactive drag turntable, D3 SVG)
  const avW = 190;
  const avH = 210;
  const avSvg = d3
    .select(avatarWrap)
    .append('svg')
    .attr('viewBox', `0 0 ${avW} ${avH}`)
    .attr('class', 'inv-avatar-svg')
    .attr('aria-label', 'Unit K-04 articulated rig preview');

  // Subtle calibration grid + pedestal ellipse
  avSvg
    .append('ellipse')
    .attr('cx', avW / 2)
    .attr('cy', avH - 18)
    .attr('rx', 52)
    .attr('ry', 11)
    .attr('fill', 'none')
    .attr('stroke', 'rgba(24, 224, 208, 0.35)')
    .attr('stroke-width', 1)
    .attr('stroke-dasharray', '3 3');

  const boneLayer = avSvg.append('g').attr('class', 'inv-bones');
  const jointLayer = avSvg.append('g').attr('class', 'inv-joints');

  avSvg
    .append('text')
    .attr('x', avW / 2)
    .attr('y', 14)
    .attr('text-anchor', 'middle')
    .attr('class', 'inv-viz-label')
    .text('UNIT K-04 // DRAG TO ROTATE');

  let yaw = 0.42;
  let dragging = false;
  let lastX = 0;
  let lastState: HudState | null = null;

  avatarWrap.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    avatarWrap.setPointerCapture?.(e.pointerId);
  });
  avatarWrap.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    yaw += (e.clientX - lastX) * 0.014;
    lastX = e.clientX;
    if (lastState) renderAvatar(lastState);
  });
  avatarWrap.addEventListener('pointerup', () => {
    dragging = false;
  });

  function project(j: Joint3D): { x: number; y: number; depth: number } {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const rx = j.x * c - j.z * s;
    const rz = j.x * s + j.z * c;
    const scale = 96 / (1 + rz * 0.16);
    return {
      x: avW / 2 + rx * scale,
      y: avH - 22 - j.y * scale,
      depth: rz,
    };
  }

  function renderAvatar(s: HudState): void {
    const pts = new Map<string, { x: number; y: number; depth: number; joint: Joint3D }>();
    for (const j of JOINTS) pts.set(j.id, { ...project(j), joint: j });

    const boneData = BONES.map(([a, b]) => ({ a: pts.get(a)!, b: pts.get(b)! }));
    boneLayer
      .selectAll<SVGLineElement, (typeof boneData)[number]>('line')
      .data(boneData)
      .join('line')
      .attr('x1', (d) => d.a.x)
      .attr('y1', (d) => d.a.y)
      .attr('x2', (d) => d.b.x)
      .attr('y2', (d) => d.b.y)
      .attr('stroke', 'rgba(232, 236, 242, 0.78)')
      .attr('stroke-width', 2.4)
      .attr('stroke-linecap', 'round');

    const headPt = pts.get('head')!;
    const jointArr = Array.from(pts.values()).sort((a, b) => a.depth - b.depth);

    jointLayer
      .selectAll<SVGCircleElement, (typeof jointArr)[number]>('circle')
      .data(jointArr, (d) => d.joint.id)
      .join('circle')
      .attr('cx', (d) => d.x)
      .attr('cy', (d) => d.y)
      .attr('r', (d) => (d.joint.id === 'head' ? 11 : d.joint.slot ? 5.2 : 3))
      .attr('fill', (d) => {
        if (d.joint.id === 'head') return '#ebedf2';
        if (d.joint.slot) {
          const item = s.equipped[d.joint.slot];
          if (item) return TIER_HEX[item.tier] ?? '#18e0d0';
        }
        return '#161a22';
      })
      .attr('stroke', (d) => {
        if (d.joint.id === 'shR') return '#d91834';
        if (d.joint.slot && s.equipped[d.joint.slot]) return '#ffffff';
        return 'rgba(24, 224, 208, 0.65)';
      })
      .attr('stroke-width', (d) => (d.joint.id === 'head' ? 2 : 1.4));

    // Visor slit on helmet
    jointLayer
      .selectAll('line.inv-visor')
      .data([headPt])
      .join('line')
      .attr('class', 'inv-visor')
      .attr('x1', headPt.x - 6)
      .attr('y1', headPt.y)
      .attr('x2', headPt.x + 6)
      .attr('y2', headPt.y)
      .attr('stroke', '#090a0d')
      .attr('stroke-width', 3);
  }

  // 2. D3 6-Axis Combat Telemetry Radar Chart
  const rdSize = 210;
  const cx = rdSize / 2;
  const cy = rdSize / 2 + 4;
  const maxR = 68;
  const axes = ['DMG', 'CRIT', 'SPD', 'ARMOR', 'HP', 'UTIL'] as const;

  const rdSvg = d3
    .select(radarWrap)
    .append('svg')
    .attr('viewBox', `0 0 ${rdSize} ${rdSize}`)
    .attr('class', 'inv-radar-svg')
    .attr('aria-label', 'Combat telemetry radar chart');

  rdSvg
    .append('text')
    .attr('x', cx)
    .attr('y', 14)
    .attr('text-anchor', 'middle')
    .attr('class', 'inv-viz-label')
    .text('COMBAT TELEMETRY');

  const g = rdSvg.append('g').attr('transform', `translate(${cx},${cy})`);
  const rScale = d3.scaleLinear().domain([0, 1]).range([0, maxR]);
  const angleStep = (Math.PI * 2) / axes.length;

  // Concentric reference rings
  for (const level of [0.33, 0.66, 1.0]) {
    const ringPts = axes.map((_, i): [number, number] => [i * angleStep, rScale(level)]);
    const ringGen = d3.lineRadial<[number, number]>().curve(d3.curveLinearClosed);
    g.append('path')
      .attr('d', ringGen(ringPts) ?? '')
      .attr('fill', 'none')
      .attr('stroke', 'rgba(255,255,255,0.14)')
      .attr('stroke-width', 1);
  }

  // Spoke lines + labels
  axes.forEach((label, i) => {
    const a = i * angleStep - Math.PI / 2;
    const x2 = Math.cos(a) * maxR;
    const y2 = Math.sin(a) * maxR;
    g.append('line')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', x2)
      .attr('y2', y2)
      .attr('stroke', 'rgba(255,255,255,0.12)')
      .attr('stroke-width', 1);
    g.append('text')
      .attr('x', Math.cos(a) * (maxR + 15))
      .attr('y', Math.sin(a) * (maxR + 15) + 3)
      .attr('text-anchor', 'middle')
      .attr('class', 'inv-radar-axis')
      .text(label);
  });

  const radarPoly = g
    .append('path')
    .attr('fill', 'rgba(24, 224, 208, 0.2)')
    .attr('stroke', '#18e0d0')
    .attr('stroke-width', 1.8);

  const radarDots = g.append('g');

  function renderRadar(s: HudState): void {
    const sh = s.sheet;
    const clamp01 = (v: number) => Math.max(0.14, Math.min(1, v));
    const vals: number[] = [
      clamp01((10 + (sh.damage ?? 0) + (sh.damagePct ?? 0) * 0.6) / 90),
      clamp01((12 + (sh.critPct ?? 0)) / 65),
      clamp01((100 + (sh.moveSpeedPct ?? 0) + (sh.attackSpeedPct ?? 0)) / 220),
      clamp01((sh.armor ?? 0) / 80),
      clamp01((s.hpMax ?? 100) / 260),
      clamp01((15 + (sh.cooldownPct ?? 0) + (sh.dodgeDistancePct ?? 0) + (sh.leechPct ?? 0)) / 95),
    ];
    const pts = vals.map((v, i): [number, number] => [i * angleStep, rScale(v)]);
    const gen = d3.lineRadial<[number, number]>().curve(d3.curveLinearClosed);
    radarPoly.attr('d', gen(pts) ?? '');

    const xy = vals.map((v, i) => {
      const a = i * angleStep - Math.PI / 2;
      const r = rScale(v);
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    });
    radarDots
      .selectAll<SVGCircleElement, { x: number; y: number }>('circle')
      .data(xy)
      .join('circle')
      .attr('cx', (d) => d.x)
      .attr('cy', (d) => d.y)
      .attr('r', 3)
      .attr('fill', '#ff2442')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1);
  }

  return {
    el,
    update(s) {
      lastState = s;
      renderAvatar(s);
      renderRadar(s);
    },
  };
}
