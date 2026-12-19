/**
 * Posable avatar: an abstract 2D figure placed by forward kinematics (`skeleton.ts`). Equipped slots
 * draw their bones solid with a tier-coloured joint; the hovered slot's bones are marked in cyan with
 * joint-angle readouts. With `callouts`, all six slots carry a hairline leader to a label column, as in
 * a technical drawing. Pose changes ease joint angles on the screen's ticker.
 */
import { interpolateNumberArray } from 'd3-interpolate';
import { select } from 'd3-selection';
import { TIER_COLORS } from '../../../sim/items/tuning';
import type { Item, ItemSlot } from '../../../sim/items/types';
import { cssColor, tierPips } from '../icons';
import { STR } from '../strings';
import { BONES, bonesOf, forwardKinematics, type Placed, POSES, type PoseName, SLOT_POSE } from './skeleton';
import type { Ticker } from './ticker';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

/** Label column and the bone each slot's leader starts from. */
const CALLOUTS: readonly { slot: ItemSlot; side: 'l' | 'r'; bone: string; row: number }[] = [
  { slot: 'head', side: 'l', bone: 'head', row: 0 },
  { slot: 'gloves', side: 'l', bone: 'foreL', row: 1 },
  { slot: 'boots', side: 'l', bone: 'shinL', row: 2 },
  { slot: 'chest', side: 'r', bone: 'spine', row: 0 },
  { slot: 'weapon', side: 'r', bone: 'weapon', row: 1 },
  { slot: 'lanyard', side: 'r', bone: 'tag', row: 2 },
];

export interface Avatar {
  readonly el: SVGSVGElement;
  update(equipped: Record<ItemSlot, Item | null>): void;
  /** Mark a slot (or none) and move to its pose. */
  focus(slot: ItemSlot | null): void;
  pose(): PoseName;
}

export function createAvatar(
  ticker: Ticker,
  opts: { width?: number; height?: number; scale?: number; callouts?: boolean } = {},
): Avatar {
  const W = opts.width ?? 220;
  const H = opts.height ?? 230;
  const k = opts.scale ?? 1;
  const callouts = opts.callouts !== false;
  const bonesScaled = BONES.map((b) => ({ ...b, len: b.len * k }));
  const id = `cs-av-${++uid}`;
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.setAttribute('class', `cs-avatar${callouts ? ' cs-avatar-large' : ''}`);
  el.setAttribute('role', 'img');
  el.setAttribute('data-testid', 'cs-avatar');
  const svg = select(el);
  const title = svg.append('title');
  const root = { x: W / 2, y: H * 0.47 };
  const groundY = root.y + 62 * k;

  // Calibration grid, turntable, ground line and plumb line.
  const grid = svg.append('g').attr('class', 'cs-av-grid');
  for (let x = (W / 2) % 16; x < W; x += 16)
    grid.append('line').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', H);
  for (let y = groundY % 16; y < H; y += 16)
    grid.append('line').attr('y1', y).attr('y2', y).attr('x1', 0).attr('x2', W);
  svg
    .append('ellipse')
    .attr('class', 'cs-av-turntable')
    .attr('cx', root.x)
    .attr('cy', groundY)
    .attr('rx', 44 * k)
    .attr('ry', 7 * k);
  svg
    .append('line')
    .attr('class', 'cs-av-ground')
    .attr('x1', 8)
    .attr('x2', W - 8)
    .attr('y1', groundY)
    .attr('y2', groundY);
  svg
    .append('line')
    .attr('class', 'cs-av-plumb')
    .attr('x1', root.x)
    .attr('x2', root.x)
    .attr('y1', 18)
    .attr('y2', groundY + 6);
  const poseLabel = svg
    .append('text')
    .attr('class', 'cs-av-pose')
    .attr('x', 4)
    .attr('y', H - 5);
  const leaders = svg.append('g').attr('class', 'cs-av-leaders');
  const bones = svg.append('g').attr('class', 'cs-av-bones');
  const joints = svg.append('g').attr('class', 'cs-av-joints');
  const headRing = svg
    .append('circle')
    .attr('class', 'cs-av-head')
    .attr('r', 6.5 * k);
  const readouts = svg.append('g').attr('class', 'cs-av-readouts');

  let equipped: Record<ItemSlot, Item | null> | null = null;
  let marked: ItemSlot | null = null;
  let current: PoseName = 'idle';
  let angles: ArrayLike<number> = Float64Array.from(BONES.map((b) => POSES.idle[b.id] ?? 0));

  function drawLeaders(placed: Map<string, Placed>): void {
    if (!callouts) return;
    const top = 26;
    const step = (groundY - top - 10) / 2;
    const data = CALLOUTS.map((c) => {
      const p = placed.get(c.bone) as Placed;
      const bx = (p.x0 + p.x1) / 2;
      const by = (p.y0 + p.y1) / 2;
      const ly = top + c.row * step;
      const lx = c.side === 'l' ? 4 : W - 4;
      const knee = c.side === 'l' ? 62 : W - 62;
      const it = equipped?.[c.slot] ?? null;
      return { ...c, bx, by, lx, ly, knee, it };
    });
    leaders
      .selectAll<SVGGElement, (typeof data)[number]>('g')
      .data(data, (d) => d.slot)
      .join((enter) => {
        const g = enter.append('g');
        g.append('polyline');
        g.append('circle').attr('r', 1.4);
        g.append('text').attr('class', 'cs-av-lab-slot');
        g.append('text').attr('class', 'cs-av-lab-tier');
        return g;
      })
      .attr('class', (d) => `cs-av-leader${d.it ? ' eq' : ''}${d.slot === marked ? ' marked' : ''}`)
      .attr('data-slot', (d) => d.slot)
      .each(function (d) {
        const g = select(this);
        const anchor = d.side === 'l' ? 'start' : 'end';
        g.select('polyline').attr('points', `${d.lx},${d.ly + 3} ${d.knee},${d.ly + 3} ${d.bx},${d.by}`);
        g.select('circle').attr('cx', d.bx).attr('cy', d.by);
        g.select('text.cs-av-lab-slot')
          .attr('x', d.lx)
          .attr('y', d.ly)
          .attr('text-anchor', anchor)
          .text(STR.slots[d.slot].toUpperCase());
        g.select('text.cs-av-lab-tier')
          .attr('x', d.lx)
          .attr('y', d.ly + 12)
          .attr('text-anchor', anchor)
          .attr('style', d.it ? `fill:${cssColor(TIER_COLORS[d.it.tier])}` : null)
          .text(d.it ? `${tierPips(d.it.tier)} T${d.it.tier}` : '—');
      });
  }

  function draw(a: ArrayLike<number>): void {
    angles = a;
    const map: Record<string, number> = {};
    BONES.forEach((b, i) => {
      map[b.id] = a[i] ?? 0;
    });
    const placed = forwardKinematics(bonesScaled, map, root, -90);
    const markedBones = marked ? new Set(bonesOf(marked)) : new Set<string>();
    const data = bonesScaled.map((b) => {
      const p = placed.get(b.id) as Placed;
      const item = b.slot && equipped ? equipped[b.slot] : null;
      return { b, p, item };
    });
    bones
      .selectAll<SVGLineElement, (typeof data)[number]>('line')
      .data(data, (d) => d.b.id)
      .join('line')
      .attr('x1', (d) => d.p.x0)
      .attr('y1', (d) => d.p.y0)
      .attr('x2', (d) => d.p.x1)
      .attr('y2', (d) => d.p.y1)
      .attr('data-bone', (d) => d.b.id)
      .attr('class', (d) =>
        [
          'cs-bone',
          d.b.minor ? 'minor' : '',
          d.b.id === 'weapon' ? 'weapon' : '',
          d.item ? 'eq' : '',
          markedBones.has(d.b.id) ? 'marked' : '',
        ]
          .filter(Boolean)
          .join(' '),
      );
    const jointData = data.filter((d) => !d.b.minor && d.b.id !== 'head');
    joints
      .selectAll<SVGRectElement, (typeof data)[number]>('rect')
      .data(jointData, (d) => d.b.id)
      .join('rect')
      .attr('x', (d) => d.p.x0 - 1.75)
      .attr('y', (d) => d.p.y0 - 1.75)
      .attr('width', 3.5)
      .attr('height', 3.5)
      .attr('class', (d) => (d.item ? 'eq' : ''))
      .style('fill', (d) => (d.item ? cssColor(TIER_COLORS[d.item.tier]) : null));
    const head = placed.get('head');
    if (head) {
      headRing
        .attr('cx', (head.x0 + head.x1 * 2) / 3)
        .attr('cy', (head.y0 + head.y1 * 2) / 3)
        .classed('eq', !!equipped?.head)
        .classed('marked', marked === 'head');
    }

    // Joint angle readouts on the marked chain.
    const rd = marked && callouts ? data.filter((d) => markedBones.has(d.b.id)) : [];
    readouts
      .selectAll<SVGTextElement, (typeof rd)[number]>('text')
      .data(rd, (d) => d.b.id)
      .join('text')
      .attr('x', (d) => d.p.x0 + 5)
      .attr('y', (d) => d.p.y0 - 3)
      .text((d) => `${Math.round((((d.p.abs % 360) + 540) % 360) - 180)}°`);
    drawLeaders(placed);
  }

  function setPose(p: PoseName): void {
    current = p;
    poseLabel.text(`POSE ${p.toUpperCase()} · FK ${BONES.length} SEG`);
    el.dataset.pose = p;
    const target = Float64Array.from(BONES.map((b) => POSES[p][b.id] ?? POSES.idle[b.id] ?? 0));
    ticker.run(id, interpolateNumberArray(Float64Array.from(angles), target), (v) => draw(v), 520);
  }

  setPose('idle');
  return {
    el,
    update(eq) {
      equipped = eq;
      const worn = (Object.keys(eq) as ItemSlot[]).filter((s) => eq[s]);
      title.text(
        `K-04 figure, pose ${current}. Equipped: ${worn.map((s) => STR.slots[s]).join(', ') || 'nothing'}`,
      );
      draw(angles);
    },
    focus(slot) {
      if (slot === marked) return;
      marked = slot;
      el.dataset.marked = slot ?? '';
      setPose(slot ? SLOT_POSE[slot] : 'idle');
      draw(angles);
    },
    pose: () => current,
  };
}
