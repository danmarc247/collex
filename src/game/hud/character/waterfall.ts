/**
 * Damage waterfall: weapon base, flat affixes, level scaling, damage % and crit expectation as floating
 * segments on one scale, with exact numbers; the expected hit as total; and, during a preview, the
 * swapped expected hit as a cyan marker. Bars ease on the screen's ticker.
 */
import { interpolateNumberArray } from 'd3-interpolate';
import { scaleLinear } from 'd3-scale';
import { select } from 'd3-selection';
import { fmt1, fmtSigned1, type Waterfall } from './characterMath';
import type { Ticker } from './ticker';

const NS = 'http://www.w3.org/2000/svg';
const W = 420;
const ROW = 26;
const LABEL_W = 96;
const VALUE_W = 64;
let uid = 0;

export interface WaterfallView {
  readonly el: HTMLElement;
  update(current: Waterfall, preview: Waterfall | null, combo?: readonly number[]): void;
}

export function createWaterfall(ticker: Ticker): WaterfallView {
  const id = `cs-wf-${++uid}`;
  const el = document.createElement('figure');
  el.className = 'cs-waterfall';
  el.dataset.testid = 'cs-waterfall';
  const svgEl = document.createElementNS(NS, 'svg');
  const rows = 6;
  const H = rows * ROW + 26;
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svgEl.setAttribute('role', 'img');
  el.append(svgEl);
  const comboEl = document.createElement('div');
  comboEl.className = 'cs-combo';
  const caption = document.createElement('figcaption');
  caption.className = 'cs-caption';
  el.append(comboEl, caption);
  const svg = select(svgEl);
  const title = svg.append('title');
  const x = scaleLinear().range([LABEL_W, W - VALUE_W]);
  const axis = svg.append('g').attr('class', 'cs-wf-axis');
  const body = svg.append('g');
  const marker = svg.append('g').attr('class', 'cs-wf-preview').attr('opacity', 0);
  marker
    .append('line')
    .attr('y1', 2)
    .attr('y2', rows * ROW + 2);
  const markerText = marker
    .append('text')
    .attr('y', rows * ROW + 16)
    .attr('text-anchor', 'middle');

  // Shown bar ends: [from0, to0, from1, to1, ..., totalTo, previewX].
  let shown: ArrayLike<number> = new Float64Array(rows * 2 + 1);
  let first = true;
  let last: { cur: Waterfall; prev: Waterfall | null } | null = null;

  function draw(v: ArrayLike<number>): void {
    shown = v;
    if (!last) return;
    const { cur, prev } = last;
    const data = [
      ...cur.segments.map((s, i) => ({
        key: s.key,
        label: s.label,
        text: i === 0 ? fmt1(s.value) : fmtSigned1(s.value),
        i,
      })),
      { key: 'total', label: 'EXPECTED HIT', text: fmt1(cur.expected), i: cur.segments.length },
    ];
    body
      .selectAll<SVGGElement, (typeof data)[number]>('g.cs-wf-row')
      .data(data, (d) => d.key)
      .join((enter) => {
        const r = enter.append('g').attr('class', (d) => `cs-wf-row cs-wf-${d.key}`);
        r.append('text').attr('class', 'cs-wf-label').attr('x', 0);
        r.append('rect').attr('class', 'cs-wf-bar');
        r.append('line').attr('class', 'cs-wf-link');
        r.append('text').attr('class', 'cs-wf-val').attr('x', W).attr('text-anchor', 'end');
        return r;
      })
      .attr('transform', (d) => `translate(0,${d.i * ROW + (d.key === 'total' ? 6 : 0)})`)
      .each(function (d) {
        const row = select(this);
        const a = v[d.i * 2] ?? 0;
        const b = v[d.i * 2 + 1] ?? 0;
        const x0 = x(Math.min(a, b));
        const x1 = x(Math.max(a, b));
        row
          .select('text.cs-wf-label')
          .attr('y', ROW * 0.62)
          .text(d.label);
        row
          .select('rect.cs-wf-bar')
          .attr('x', x0)
          .attr('y', 4)
          .attr('width', Math.max(0.5, x1 - x0))
          .attr('height', ROW - 8);
        // Connector from this bar's end down to the next row.
        row
          .select('line.cs-wf-link')
          .attr('x1', x(b))
          .attr('x2', x(b))
          .attr('y1', ROW - 4)
          .attr('y2', d.key === 'total' ? ROW - 4 : ROW + 4);
        row
          .select('text.cs-wf-val')
          .attr('y', ROW * 0.62)
          .text(d.text);
      });
    const px = v[rows * 2] ?? 0;
    marker.attr('opacity', prev ? 1 : 0).attr('transform', `translate(${x(px)},0)`);
    if (prev) {
      const d = prev.expected - cur.expected;
      markerText.text(`${fmt1(prev.expected)} (${d >= 0 ? '▲' : '▼'} ${fmtSigned1(d)})`);
    }
  }

  return {
    el,
    update(cur, prev, combo = []) {
      last = { cur, prev };
      const top = Math.max(1e-9, ...combo);
      comboEl.replaceChildren(
        ...combo.map((v, i) => {
          const cell = document.createElement('span');
          cell.className = 'cs-combo-step';
          const mult = cur.expected > 0 ? v / cur.expected : 1;
          const lab = document.createElement('span');
          lab.className = 'cs-combo-lab';
          lab.textContent = `COMBO ${i + 1} ×${mult.toFixed(2)}`;
          const val = document.createElement('span');
          val.className = 'cs-combo-val';
          val.textContent = fmt1(v);
          const bar = document.createElement('span');
          bar.className = 'cs-combo-bar';
          bar.style.width = `${((v / top) * 100).toFixed(1)}%`;
          cell.append(lab, val, bar);
          return cell;
        }),
      );
      const max = Math.max(1, cur.expected, prev?.expected ?? 0, ...cur.segments.map((s) => s.to)) * 1.05;
      x.domain([0, max]);
      const ticks = x.ticks(5);
      axis
        .selectAll<SVGGElement, number>('g')
        .data(ticks)
        .join((enter) => {
          const t = enter.append('g');
          t.append('line')
            .attr('y1', 0)
            .attr('y2', rows * ROW + 4);
          t.append('text')
            .attr('y', rows * ROW + 16)
            .attr('text-anchor', 'middle');
          return t;
        })
        .attr('transform', (d) => `translate(${x(d)},0)`)
        .select('text')
        .text((d) => String(d));
      const target = new Float64Array(rows * 2 + 1);
      cur.segments.forEach((s, i) => {
        target[i * 2] = s.from;
        target[i * 2 + 1] = s.to;
      });
      target[cur.segments.length * 2] = 0;
      target[cur.segments.length * 2 + 1] = cur.expected;
      target[rows * 2] = prev?.expected ?? cur.expected;
      const crit = `${Math.round(cur.critChance * 100)}% × ${cur.critMult.toFixed(2)}`;
      caption.textContent = `Per hit before combo multipliers. Crit ${crit}.`;
      title.text(
        `Damage per hit: ${cur.segments.map((s) => `${s.label.toLowerCase()} ${fmtSigned1(s.value)}`).join(', ')}; expected ${fmt1(cur.expected)}`,
      );
      if (first) {
        first = false;
        draw(target);
        return;
      }
      ticker.run(id, interpolateNumberArray(Float64Array.from(shown), target), (v) => draw(v), 420);
    },
  };
}
