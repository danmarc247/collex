/**
 * XP ring: level and progress to the next level as a thin arc inside a 60-tick dial, with tabular
 * numbers (level, XP / XP needed, percent rounded down). The arc eases on the screen's ticker.
 */
import { levelLabel, xpProgress } from './characterMath';
import { arc, interpolateNumber, select } from './d3Adapter';
import type { Ticker } from './ticker';

const NS = 'http://www.w3.org/2000/svg';
const S = 148;
const R = 60;
let uid = 0;

export interface XpRing {
  readonly el: SVGSVGElement;
  update(level: number, xp: number, xpNext: number): void;
}

export function createXpRing(ticker: Ticker): XpRing {
  const id = `cs-xp-${++uid}`;
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', `0 0 ${S} ${S}`);
  el.setAttribute('class', 'cs-xp');
  el.setAttribute('role', 'img');
  el.setAttribute('data-testid', 'cs-xp');
  const svg = select(el);
  const title = svg.append('title');
  const g = svg.append('g').attr('transform', `translate(${S / 2},${S / 2})`);
  const ticks = g.append('g').attr('class', 'cs-xp-ticks');
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    const r0 = R + 5;
    const r1 = R + (long ? 11 : 8);
    ticks
      .append('line')
      .attr('data-i', i)
      .attr('x1', Math.sin(a) * r0)
      .attr('y1', -Math.cos(a) * r0)
      .attr('x2', Math.sin(a) * r1)
      .attr('y2', -Math.cos(a) * r1)
      .attr('class', long ? 'long' : '');
  }
  const ring = arc<number>()
    .innerRadius(R - 1.5)
    .outerRadius(R + 1.5)
    .startAngle(0)
    .endAngle((d) => d * Math.PI * 2);
  g.append('path')
    .attr('class', 'cs-xp-track')
    .attr('d', ring(1) ?? '');
  const fill = g.append('path').attr('class', 'cs-xp-fill');
  const lv = g.append('text').attr('class', 'cs-xp-level').attr('y', -4).attr('text-anchor', 'middle');
  const nums = g.append('text').attr('class', 'cs-xp-nums').attr('y', 14).attr('text-anchor', 'middle');
  const pct = g.append('text').attr('class', 'cs-xp-pct').attr('y', 28).attr('text-anchor', 'middle');

  let shown = 0;
  let first = true;
  let hasRendered = false;
  let lastLevel = Number.NaN;
  let lastXp = Number.NaN;
  let lastXpNext = Number.NaN;
  const lit = ticks.selectAll<SVGLineElement, unknown>('line');
  const draw = (f: number) => {
    shown = f;
    fill.attr('d', ring(Math.max(0.0001, f)) ?? '');
    lit.classed('lit', (_, i) => i / 60 < f);
  };

  return {
    el,
    update(level, xp, xpNext) {
      if (
        hasRendered &&
        Object.is(level, lastLevel) &&
        Object.is(xp, lastXp) &&
        Object.is(xpNext, lastXpNext)
      ) {
        return;
      }
      hasRendered = true;
      lastLevel = level;
      lastXp = xp;
      lastXpNext = xpNext;

      const p = xpProgress(level, xp, xpNext);
      lv.text(levelLabel(level));
      nums.text(p.atCap ? 'MAX' : `${xp} / ${xpNext}`);
      pct.text(p.atCap ? '' : `${p.pct} %`);
      el.dataset.pct = String(p.pct);
      title.text(
        p.atCap
          ? `Level ${level}, maximum level`
          : `Level ${level}, ${xp} of ${xpNext} XP to the next level, ${p.pct} percent`,
      );
      if (first) {
        first = false;
        draw(p.frac);
        return;
      }
      ticker.run(id, interpolateNumber(shown, p.frac), draw, 600);
    },
  };
}
