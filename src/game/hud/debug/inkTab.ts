/**
 * Debug tab: INK STORY GRAPH (read-only).
 *
 * Nodes are knots, stitches and functions from a light parse of story/*.ink (parsers.ts);
 * edges are diverts, choice diverts, threads and tunnels. D3 force layout, computed once when the
 * tab opens (no per-frame work), clustered by source file; pan and zoom with d3-zoom. Clicking or
 * pressing Enter on a node shows its text lines, choices and links. Search highlights matches and
 * lists them as buttons. "Visited" reads visit counts from the running story through the
 * read-only query on the active game.
 */
import { select } from '../character/d3Adapter';
import { h, setText, svg } from '../dom';
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
  zoom,
  zoomIdentity,
} from './d3Graph';
import { loadDevData } from './devData';
import { asInkPayload, buildInkGraph, type InkGraph, type InkNode, searchInk } from './parsers';
import type { DebugTabMount } from './types';
import { chip, emptyState, loading, searchBox, section, toolbar } from './ui';

interface SimNode extends SimulationNodeDatum {
  id: string;
  node: InkNode;
  fileIndex: number;
}
type SimLink = SimulationLinkDatum<SimNode> & { kind: string };

const W = 900;
const H = 560;
const radius = (n: InkNode) =>
  n.kind === 'knot' ? 6 : n.kind === 'root' ? 8 : n.kind === 'function' ? 4 : 3.5;

/** Runs the force layout to rest synchronously; deterministic for the same graph. */
export function layoutInk(graph: InkGraph): { nodes: SimNode[]; links: SimLink[] } {
  const files = [...new Set(graph.nodes.map((n) => n.file))].sort();
  const cols = Math.ceil(Math.sqrt(files.length));
  const nodes: SimNode[] = graph.nodes.map((n, i) => {
    const fi = files.indexOf(n.file);
    // Seeded start positions (no Math.random): a spiral inside the file's cell.
    const a = i * 2.399963;
    const r = 6 * Math.sqrt(i % 400);
    const cx = ((fi % cols) + 0.5) * (W / cols);
    const cy = (Math.floor(fi / cols) + 0.5) * (H / Math.ceil(files.length / cols));
    return { id: n.id, node: n, fileIndex: fi, x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const links: SimLink[] = graph.edges
    .filter((e) => byId.has(e.from) && byId.has(e.to) && e.from !== e.to)
    .map((e) => ({ source: e.from, target: e.to, kind: e.kind }));
  const rows = Math.ceil(files.length / cols);
  const sim = forceSimulation(nodes)
    .force(
      'link',
      forceLink<SimNode, SimLink>(links)
        .id((d) => d.id)
        .distance(26)
        .strength(0.25),
    )
    .force('charge', forceManyBody<SimNode>().strength(-38).distanceMax(220))
    .force(
      'collide',
      forceCollide<SimNode>((d) => radius(d.node) + 3),
    )
    .force('x', forceX<SimNode>((d) => ((d.fileIndex % cols) + 0.5) * (W / cols)).strength(0.08))
    .force('y', forceY<SimNode>((d) => (Math.floor(d.fileIndex / cols) + 0.5) * (H / rows)).strength(0.08))
    .stop();
  for (let i = 0; i < 260; i++) sim.tick();
  return { nodes, links };
}

export const mountInkTab: DebugTabMount = ({ intents }) => {
  const el = section(loading('INK SOURCES'));
  el.dataset.testid = 'dbg-ink';
  let disposed = false;
  let cleanup: (() => void) | null = null;

  void loadDevData('ink').then((res) => {
    if (disposed) return;
    const payload = res.ok ? asInkPayload(res.data) : null;
    if (!payload || Object.keys(payload.files).length === 0) {
      el.replaceChildren(emptyState('dbg-ink-empty', res.ok ? 'No .ink files found.' : res.reason));
      return;
    }
    const graph = buildInkGraph(payload.files);
    const { nodes, links } = layoutInk(graph);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const files = [...new Set(graph.nodes.map((n) => n.file))].sort();

    const root = svg('svg', {
      class: 'dbgx-ink-svg',
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': 'Ink knot and stitch graph',
    }) as SVGSVGElement;
    const defs = svg('defs');
    defs.innerHTML =
      '<marker id="dbgx-arrow" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L6,3L0,6z" fill="currentColor"/></marker>';
    const viewport = svg('g');
    const edgeLayer = svg('g', { class: 'dbgx-ink-edges' });
    const nodeLayer = svg('g', { class: 'dbgx-ink-nodes' });
    viewport.append(edgeLayer, nodeLayer);
    root.append(defs, viewport);

    const edgeEls: { el: SVGElement; from: string; to: string }[] = [];
    for (const l of links) {
      const s = l.source as SimNode;
      const t = l.target as SimNode;
      const line = svg('line', {
        x1: (s.x ?? 0).toFixed(1),
        y1: (s.y ?? 0).toFixed(1),
        x2: (t.x ?? 0).toFixed(1),
        y2: (t.y ?? 0).toFixed(1),
        class: `dbgx-edge kind-${l.kind}`,
        'marker-end': 'url(#dbgx-arrow)',
      });
      edgeEls.push({ el: line, from: s.id, to: t.id });
      edgeLayer.append(line);
    }
    const nodeEls = new Map<string, SVGElement>();
    for (const n of nodes) {
      const g = svg('g', {
        class: `dbgx-node kind-${n.node.kind} file-${n.fileIndex % 8}`,
        transform: `translate(${(n.x ?? 0).toFixed(1)},${(n.y ?? 0).toFixed(1)})`,
        tabindex: 0,
        role: 'button',
        'aria-label': `${n.node.kind} ${n.id}`,
        'data-node': n.id,
      });
      g.append(svg('circle', { r: radius(n.node) }));
      if (n.node.kind !== 'stitch') {
        const label = svg('text', { x: radius(n.node) + 2, y: 3 });
        label.textContent = n.id;
        g.append(label);
      }
      const title = svg('title');
      title.textContent = `${n.id} (${n.node.file}:${n.node.line})`;
      g.append(title);
      g.addEventListener('click', () => selectNode(n.id));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          selectNode(n.id);
        }
      });
      nodeEls.set(n.id, g);
      nodeLayer.append(g);
    }

    const zoomer = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 8])
      .on('zoom', (ev: { transform: { toString(): string } }) => {
        viewport.setAttribute('transform', ev.transform.toString());
      });
    const sel = select(root);
    sel.call(zoomer);

    const detail = h('div', { class: 'dbgx-ink-detail', 'aria-live': 'polite' });
    const hits = h('div', { class: 'dbgx-ink-hits' });
    const stats = h('span', { class: 'muted small mono' });
    let selected: string | null = null;

    const linkBtn = (id: string) => {
      const b = h('button', { type: 'button', class: 'dbgx-link mono', text: id });
      b.addEventListener('click', () => selectNode(id, true));
      return b;
    };

    function selectNode(id: string, center = false): void {
      const n = byId.get(id);
      if (!n) return;
      if (selected) nodeEls.get(selected)?.classList.remove('selected');
      selected = id;
      nodeEls.get(id)?.classList.add('selected');
      for (const e of edgeEls) e.el.classList.toggle('active', e.from === id || e.to === id);
      if (center) {
        sel.call(
          zoomer.transform,
          zoomIdentity.translate(W / 2 - (n.x ?? 0) * 2, H / 2 - (n.y ?? 0) * 2).scale(2),
        );
      }
      const out = graph.edges.filter((e) => e.from === id);
      const inc = graph.edges.filter((e) => e.to === id);
      const visits = intents?.storyVisits?.()?.visitCount(id);
      detail.replaceChildren(
        h(
          'div',
          { class: 'dbg-card-head' },
          h('strong', { class: 'mono', text: id }),
          chip(n.node.kind.toUpperCase()),
          chip(`${n.node.file}:${n.node.line}`, 'muted-chip'),
          visits === undefined ? '' : chip(`VISITS ${visits}`, visits > 0 ? 'live' : 'muted-chip'),
          ...n.node.speakers.map((s) => chip(s, 'type')),
        ),
        h('div', { class: 'dbg-group-title', text: `TEXT (${n.node.text.length})` }),
        h(
          'ol',
          { class: 'dbgx-ink-lines small' },
          ...n.node.text.slice(0, 80).map((t) => h('li', { text: t })),
        ),
        n.node.text.length > 80
          ? h('div', { class: 'muted small', text: `… ${n.node.text.length - 80} more` })
          : '',
        h('div', { class: 'dbg-group-title', text: `CHOICES (${n.node.choices.length})` }),
        h('ul', { class: 'dbgx-ink-lines small' }, ...n.node.choices.map((t) => h('li', { text: `[${t}]` }))),
        h(
          'div',
          { class: 'dbgx-deps small mono' },
          'OUT → ',
          ...out.map((e) => h('span', {}, linkBtn(e.to), h('span', { class: 'muted', text: ` ${e.kind} ` }))),
        ),
        h('div', { class: 'dbgx-deps small mono' }, 'IN ← ', ...inc.map((e) => linkBtn(e.from))),
      );
    }

    const runSearch = (q: string) => {
      const found = searchInk(graph, q);
      for (const [id, g] of nodeEls) {
        g.classList.toggle('hit', found.has(id));
        g.classList.toggle('dim', found.size > 0 && !found.has(id));
      }
      hits.replaceChildren(...[...found].slice(0, 40).map(linkBtn));
      if (found.size > 40) hits.append(h('span', { class: 'muted small', text: ` +${found.size - 40}` }));
    };

    const markVisited = () => {
      const probe = intents?.storyVisits?.();
      if (selected) selectNode(selected);
      let count = 0;
      for (const [id, g] of nodeEls) {
        const node = byId.get(id)?.node;
        const v = probe && node && node.kind !== 'root' ? probe.visitCount(id) : 0;
        g.classList.toggle('visited', v > 0);
        if (v > 0) count++;
      }
      setText(
        stats,
        probe
          ? `${count} of ${nodes.length} nodes visited this session`
          : 'No story running on this page. Visit counts unavailable.',
      );
    };
    const visitedBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'SHOW VISITED' });
    visitedBtn.addEventListener('click', markVisited);
    const resetBtn = h('button', { type: 'button', class: 'dbg-jump', text: 'RESET VIEW' });
    resetBtn.addEventListener('click', () => sel.call(zoomer.transform, zoomIdentity));

    const legend = h(
      'div',
      { class: 'dbgx-chips small' },
      chip(`${graph.nodes.filter((n) => n.kind === 'knot').length} KNOTS`),
      chip(`${graph.nodes.filter((n) => n.kind === 'stitch').length} STITCHES`),
      chip(`${graph.edges.length} EDGES`),
      graph.unresolved.length
        ? chip(`${graph.unresolved.length} UNRESOLVED`, 'warn')
        : chip('ALL DIVERTS RESOLVED', 'live'),
      h('span', { class: 'dbgx-key kind-divert', text: 'divert' }),
      h('span', { class: 'dbgx-key kind-choice', text: 'choice' }),
      h('span', { class: 'dbgx-key kind-thread', text: 'thread' }),
      h('span', { class: 'dbgx-key kind-tunnel', text: 'tunnel' }),
      ...files.map((f, i) => h('span', { class: `dbgx-file file-${i % 8} mono`, text: f })),
    );
    if (graph.unresolved.length) {
      legend.title = `Unresolved divert targets (variables or typos): ${graph.unresolved.join(', ')}`;
    }

    el.replaceChildren(
      toolbar(
        searchBox('Search knots, text and choices', runSearch, 'dbg-ink-search'),
        visitedBtn,
        resetBtn,
        stats,
      ),
      legend,
      hits,
      h('div', { class: 'dbgx-ink-wrap' }, root, detail),
      h('div', {
        class: 'muted small mono',
        text: `Source: ${res.ok ? res.from : ''} — graph from a light parse of the .ink sources (wheel to zoom, drag to pan).`,
      }),
    );
    setText(detail, 'Select a node to read its lines and choices.');
    cleanup = () => {
      sel.on('.zoom', null);
    };
  });

  return {
    el,
    dispose() {
      disposed = true;
      cleanup?.();
    },
  };
};
