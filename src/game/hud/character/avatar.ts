/**
 * Posable avatar: an abstract 2D figure placed by forward kinematics (`skeleton.ts`). Equipped slots
 * draw their bones solid with a tier-coloured joint; the hovered slot's bones are marked in cyan with
 * joint-angle readouts. With `callouts`, all six slots carry a hairline leader to a label column, as in
 * a technical drawing. Pose changes ease joint angles on the screen's ticker.
 */

import type { Item, ItemSlot } from '../../../sim/items';
import { TIER_COLORS } from '../../../sim/items';
import { cssColor, tierPips } from '../icons';
import { STR } from '../strings';
import { interpolateNumberArray, select } from './d3Adapter';
import { BONES, forwardKinematics, POSES, type PoseName, SLOT_POSE } from './skeleton';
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

  // The skeleton and its SVG nodes are fixed for the lifetime of this view.
  const local: Record<string, number> = {};
  const placed = forwardKinematics(bonesScaled, local, root, -90);
  function poseOf(id: string) {
    const pose = placed.get(id);
    if (!pose) throw new Error(`Missing avatar bone ${id}`);
    return pose;
  }
  const head = poseOf('head');
  const segments = bonesScaled.map((b) => {
    const line = bones
      .append('line')
      .attr('data-bone', b.id)
      .attr('class', `cs-bone${b.minor ? ' minor' : ''}${b.id === 'weapon' ? ' weapon' : ''}`);
    const joint =
      b.minor || b.id === 'head' ? null : joints.append('rect').attr('width', 3.5).attr('height', 3.5);
    return { b, p: poseOf(b.id), line, joint };
  });
  const labels = callouts
    ? CALLOUTS.map((c) => {
        const g = leaders.append('g').attr('class', 'cs-av-leader').attr('data-slot', c.slot);
        const lx = c.side === 'l' ? 4 : W - 4;
        const ly = 26 + (c.row * (groundY - 36)) / 2;
        const knee = c.side === 'l' ? 62 : W - 62;
        const anchor = c.side === 'l' ? 'start' : 'end';
        const prefix = `${lx},${ly + 3} ${knee},${ly + 3} `;
        const path = g.append('polyline');
        const dot = g.append('circle').attr('r', 1.4);
        g.append('text')
          .attr('class', 'cs-av-lab-slot')
          .attr('x', lx)
          .attr('y', ly)
          .attr('text-anchor', anchor)
          .text(STR.slots[c.slot].toUpperCase());
        const tier = g
          .append('text')
          .attr('class', 'cs-av-lab-tier')
          .attr('x', lx)
          .attr('y', ly + 12)
          .attr('text-anchor', anchor);
        return { slot: c.slot, p: poseOf(c.bone), g, prefix, path, dot, tier };
      })
    : [];
  const degrees: { node: SVGTextElement; p: ReturnType<typeof poseOf> }[] = [];
  function refreshSlots(): void {
    for (const { b, line, joint } of segments) {
      const item = b.slot ? equipped?.[b.slot] : null;
      line.classed('eq', !!item).classed('marked', b.slot === marked);
      joint?.classed('eq', !!item).style('fill', () => (item ? cssColor(TIER_COLORS[item.tier]) : null));
    }
    headRing.classed('eq', !!equipped?.head).classed('marked', marked === 'head');
    for (const { slot, g, tier } of labels) {
      const item = equipped?.[slot];
      g.classed('eq', !!item).classed('marked', slot === marked);
      tier
        .attr('style', item ? `fill:${cssColor(TIER_COLORS[item.tier])}` : null)
        .text(item ? `${tierPips(item.tier)} T${item.tier}` : '—');
    }
  }
  function bindReadouts(): void {
    degrees.length = 0;
    const chain = marked && callouts ? segments.filter(({ b }) => b.slot === marked) : [];
    readouts
      .selectAll<SVGTextElement, (typeof segments)[number]>('text')
      .data(chain, (d) => d.b.id)
      .join('text')
      .each(function (d) {
        degrees.push({ node: this, p: d.p });
      });
  }
  function draw(a: ArrayLike<number>): void {
    angles = a;
    let i = 0;
    for (const b of bonesScaled) local[b.id] = a[i++] ?? 0;
    forwardKinematics(bonesScaled, local, root, -90, placed);
    for (const { line, joint, p } of segments) {
      line.attr('x1', p.x0).attr('y1', p.y0).attr('x2', p.x1).attr('y2', p.y1);
      joint?.attr('x', p.x0 - 1.75).attr('y', p.y0 - 1.75);
    }
    headRing.attr('cx', (head.x0 + head.x1 * 2) / 3).attr('cy', (head.y0 + head.y1 * 2) / 3);
    for (const { node, p } of degrees) {
      node.setAttribute('x', String(p.x0 + 5));
      node.setAttribute('y', String(p.y0 - 3));
      const text = `${Math.round((((p.abs % 360) + 540) % 360) - 180)}°`;
      if (node.textContent !== text) node.textContent = text;
    }
    for (const { p, path, prefix, dot } of labels) {
      const bx = (p.x0 + p.x1) / 2,
        by = (p.y0 + p.y1) / 2;
      path.attr('points', `${prefix}${bx},${by}`);
      dot.attr('cx', bx).attr('cy', by);
    }
  }

  function setPose(p: PoseName): void {
    current = p;
    poseLabel.text(`POSE ${p.toUpperCase()} · FK ${BONES.length} SEG`);
    el.dataset.pose = p;
    const target = Float64Array.from(BONES.map((b) => POSES[p][b.id] ?? POSES.idle[b.id] ?? 0));
    ticker.run(id, interpolateNumberArray(Float64Array.from(angles), target), (v) => draw(v), 520);
  }

  refreshSlots();
  setPose('idle');
  return {
    el,
    update(eq) {
      equipped = eq;
      refreshSlots();
      const worn = (Object.keys(eq) as ItemSlot[]).filter((s) => eq[s]);
      title.text(
        `K-04 figure, pose ${current}. Equipped: ${worn.map((s) => STR.slots[s]).join(', ') || 'nothing'}`,
      );
      draw(angles);
    },
    focus(slot) {
      if (slot === marked) return;
      marked = slot;
      refreshSlots();
      bindReadouts();
      el.dataset.marked = slot ?? '';
      setPose(slot ? SLOT_POSE[slot] : 'idle');
      draw(angles);
    },
    pose: () => current,
  };
}
