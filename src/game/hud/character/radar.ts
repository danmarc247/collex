/**
 * Stat radar: six axes, base character (dashed), equipped build (filled) and an optional previewed swap
 * (cyan outline). Shapes morph with a D3 number-array interpolator on the screen's ticker.
 */
import { interpolateNumberArray } from 'd3-interpolate';
import { scaleLinear } from 'd3-scale';
import { select } from 'd3-selection';
import { curveLinearClosed, lineRadial } from 'd3-shape';
import { RADAR_AXES, type RadarValues, radarDomain } from './characterMath';
import type { Ticker } from './ticker';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

export interface RadarInput {
  base: RadarValues;
  build: RadarValues;
  preview: RadarValues | null;
}

export interface Radar {
  readonly el: SVGSVGElement;
  update(v: RadarInput): void;
}

const fmtAxis = [
  (v: number) => v.toFixed(1),
  (v: number) => `${Math.round(v)}%`,
  (v: number) => `${Math.round(v)}%`,
  (v: number) => `${Math.round(v)}%`,
  (v: number) => String(Math.round(v)),
  (v: number) => `${Math.round(v)}%`,
];

export function createRadar(ticker: Ticker, opts: { size?: number; label?: string } = {}): Radar {
  const size = opts.size ?? 240;
  const r = size * 0.33;
  const id = `cs-radar-${++uid}`;
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', `0 0 ${size} ${size}`);
  el.setAttribute('class', 'cs-radar');
  el.setAttribute('role', 'img');
  el.setAttribute('data-testid', 'cs-radar');
  const svg = select(el);
  const title = svg.append('title').text(opts.label ?? 'Stat radar');
  const defs = svg.append('defs');
  const grad = defs
    .append('linearGradient')
    .attr('id', `${id}-rim`)
    .attr('x1', '0')
    .attr('y1', '0')
    .attr('x2', '1')
    .attr('y2', '1');
  grad.append('stop').attr('offset', '0').attr('stop-color', '#ff2442');
  grad.append('stop').attr('offset', '1').attr('stop-color', '#18e0d0');

  const g = svg.append('g').attr('transform', `translate(${size / 2},${size / 2})`);
  const n = RADAR_AXES.length;
  const angle = (i: number) => (i / n) * Math.PI * 2;
  const unit = scaleLinear().domain([0, 1]).range([0, r]);
  const ring = lineRadial<[number, number]>()
    .angle((d) => d[0])
    .radius((d) => d[1])
    .curve(curveLinearClosed);

  // Hairline rings with 25 % steps and fine ticks on every spoke.
  for (const k of [0.25, 0.5, 0.75, 1]) {
    g.append('path')
      .attr('class', k === 1 ? 'cs-ring cs-ring-outer' : 'cs-ring')
      .attr('d', ring(RADAR_AXES.map((_, i): [number, number] => [angle(i), unit(k)])));
  }
  RADAR_AXES.forEach((label, i) => {
    const a = angle(i) - Math.PI / 2;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    g.append('line')
      .attr('class', 'cs-spoke')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', cx * (r + 4))
      .attr('y2', cy * (r + 4));
    for (let t = 1; t < 10; t++) {
      const px = cx * unit(t / 10);
      const py = cy * unit(t / 10);
      g.append('line')
        .attr('class', 'cs-tick')
        .attr('x1', px - cy * 1.5)
        .attr('y1', py + cx * 1.5)
        .attr('x2', px + cy * 1.5)
        .attr('y2', py - cx * 1.5);
    }
    const lx = cx * (r + 16);
    const ly = cy * (r + 16);
    const anchor = Math.abs(cx) < 0.2 ? 'middle' : cx > 0 ? 'start' : 'end';
    g.append('text')
      .attr('class', 'cs-axis')
      .attr('x', lx)
      .attr('y', ly - 2)
      .attr('text-anchor', anchor)
      .text(label);
    g.append('text')
      .attr('class', 'cs-axis-val')
      .attr('data-axis', i)
      .attr('x', lx)
      .attr('y', ly + 9)
      .attr('text-anchor', anchor);
  });

  const basePath = g.append('path').attr('class', 'cs-shape-base');
  const buildPath = g.append('path').attr('class', 'cs-shape-build').attr('stroke', `url(#${id}-rim)`);
  const previewPath = g.append('path').attr('class', 'cs-shape-preview');
  const dots = g.append('g').attr('class', 'cs-dots');
  const vals = g.selectAll<SVGTextElement, unknown>('text.cs-axis-val');

  // Shown state: normalised radii of base, build and preview (preview collapses onto build when off).
  let shown: ArrayLike<number> = new Float64Array(n * 3);
  let first = true;

  const pathOf = (radii: ArrayLike<number>, off: number) =>
    ring(RADAR_AXES.map((_, i): [number, number] => [angle(i), unit(radii[off + i] ?? 0)])) ?? '';

  function draw(radii: ArrayLike<number>, previewOn: boolean): void {
    shown = radii;
    basePath.attr('d', pathOf(radii, 0));
    buildPath.attr('d', pathOf(radii, n));
    previewPath.attr('d', pathOf(radii, 2 * n)).attr('opacity', previewOn ? 1 : 0);
    const pts = RADAR_AXES.map((_, i) => {
      const a = angle(i) - Math.PI / 2;
      const rr = unit(radii[n + i] ?? 0);
      return { x: Math.cos(a) * rr, y: Math.sin(a) * rr };
    });
    dots
      .selectAll<SVGRectElement, { x: number; y: number }>('rect')
      .data(pts)
      .join('rect')
      .attr('x', (d) => d.x - 1.5)
      .attr('y', (d) => d.y - 1.5)
      .attr('width', 3)
      .attr('height', 3);
  }

  return {
    el,
    update(v) {
      const dom = radarDomain([v.base, v.build, ...(v.preview ? [v.preview] : [])]);
      const target = new Float64Array(n * 3);
      for (let i = 0; i < n; i++) {
        const d = dom[i] ?? 1;
        target[i] = (v.base[i] ?? 0) / d;
        target[n + i] = (v.build[i] ?? 0) / d;
        target[2 * n + i] = ((v.preview ?? v.build)[i] ?? 0) / d;
      }
      vals.each(function (_, i) {
        const b = v.build[i] ?? 0;
        const p = v.preview?.[i];
        const f = fmtAxis[i] ?? String;
        const t = this as SVGTextElement;
        t.textContent = p !== undefined && Math.abs(p - b) > 0.05 ? `${f(b)} → ${f(p)}` : f(b);
        t.classList.toggle('up', p !== undefined && p > b + 0.05);
        t.classList.toggle('down', p !== undefined && p < b - 0.05);
      });
      title.text(
        `${opts.label ?? 'Stat radar'}: ${RADAR_AXES.map((a, i) => `${a} ${(fmtAxis[i] ?? String)(v.build[i] ?? 0)}`).join(', ')}`,
      );
      const previewOn = v.preview !== null;
      if (first) {
        first = false;
        draw(target, previewOn);
        return;
      }
      const interp = interpolateNumberArray(Float64Array.from(shown), target);
      ticker.run(id, interp, (radii) => draw(radii, previewOn), 460);
    },
  };
}
