/**
 * Damage waterfall: weapon base, flat affixes, level scaling, damage % and crit expectation as floating
 * segments on one scale, with exact numbers; the expected hit as total; and, during a preview, the
 * swapped expected hit as a cyan marker. Bars ease on the screen's ticker.
 */
import { fmt1, fmtSigned1, type Waterfall } from './characterMath';
import { interpolateNumberArray, scaleLinear, select } from './d3Adapter';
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
  const nodes = new WeakMap<
    SVGGElement,
    { bar: SVGRectElement; link: SVGLineElement; label: SVGTextElement; value: SVGTextElement }
  >();
  const geometry: { bar: SVGRectElement; link: SVGLineElement }[] = [];
  function bindRows(cur: Waterfall, prev: Waterfall | null): void {
    geometry.length = 0;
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
        r.append('text')
          .attr('class', 'cs-wf-label')
          .attr('y', ROW * 0.62)
          .attr('x', 0);
        r.append('rect')
          .attr('class', 'cs-wf-bar')
          .attr('y', 4)
          .attr('height', ROW - 8);
        r.append('line')
          .attr('class', 'cs-wf-link')
          .attr('y1', ROW - 4)
          .attr('y2', (d) => (d.key === 'total' ? ROW - 4 : ROW + 4));
        r.append('text')
          .attr('class', 'cs-wf-val')
          .attr('y', ROW * 0.62)
          .attr('x', W)
          .attr('text-anchor', 'end');
        r.each(function () {
          nodes.set(this, {
            bar: this.querySelector('.cs-wf-bar') as SVGRectElement,
            link: this.querySelector('.cs-wf-link') as SVGLineElement,
            label: this.querySelector('.cs-wf-label') as SVGTextElement,
            value: this.querySelector('.cs-wf-val') as SVGTextElement,
          });
        });
        return r;
      })
      .attr('transform', (d) => `translate(0,${d.i * ROW + (d.key === 'total' ? 6 : 0)})`)
      .each(function (d) {
        const row = nodes.get(this);
        if (!row) throw new Error('Missing waterfall row');
        geometry.push(row);
        row.label.textContent = d.label;
        row.value.textContent = d.text;
      });
    marker.attr('opacity', prev ? 1 : 0);
    if (prev) {
      const d = prev.expected - cur.expected;
      markerText.text(`${fmt1(prev.expected)} (${d >= 0 ? '▲' : '▼'} ${fmtSigned1(d)})`);
    }
  }

  function draw(v: ArrayLike<number>): void {
    shown = v;
    let i = 0;
    for (const { bar, link } of geometry) {
      const a = x(v[i++] ?? 0),
        b = x(v[i++] ?? 0);
      bar.setAttribute('x', String(Math.min(a, b)));
      bar.setAttribute('width', String(Math.max(0.5, Math.abs(b - a))));
      link.setAttribute('x1', String(b));
      link.setAttribute('x2', String(b));
    }
    marker.attr('transform', `translate(${x(v[rows * 2] ?? 0)},0)`);
  }

  return {
    el,
    update(cur, prev, combo = []) {
      bindRows(cur, prev);
      const top = Math.max(1e-9, ...combo);
      const steps = select(comboEl)
        .selectAll<HTMLSpanElement, number>('span.cs-combo-step')
        .data(combo, (_, index) => index)
        .join((enter) => {
          const cells = enter.append('span').attr('class', 'cs-combo-step');
          cells.append('span').attr('class', 'cs-combo-lab');
          cells.append('span').attr('class', 'cs-combo-val');
          cells.append('span').attr('class', 'cs-combo-bar');
          return cells;
        });
      steps.select('.cs-combo-lab').text((v, i) => {
        const mult = cur.expected > 0 ? v / cur.expected : 1;
        return `COMBO ${i + 1} ×${mult.toFixed(2)}`;
      });
      steps.select('.cs-combo-val').text((v) => fmt1(v));
      steps.select('.cs-combo-bar').style('width', (v) => `${((v / top) * 100).toFixed(1)}%`);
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
      ticker.run(id, interpolateNumberArray(Float64Array.from(shown), target), draw, 420);
    },
  };
}
