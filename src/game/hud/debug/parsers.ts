/**
 * Pure parsers for the debug view: dev-data payload types, Beads grouping, OpenSpec markdown
 * (requirements, scenarios, task checkboxes) and the ink knot/stitch graph.
 *
 * No DOM, no three, no game state: unit tested in tests/unit/hud/debugParsers.test.ts.
 */

// ---------------------------------------------------------------------------
// Payloads served by scripts/vite-devdata.mjs (or the build snapshot)
// ---------------------------------------------------------------------------

export interface BeadDependency {
  issue_id: string;
  depends_on_id: string;
  type: string;
}
export interface Bead {
  id: string;
  title: string;
  issue_type?: string;
  priority?: number;
  status?: string;
  description?: string;
  notes?: string;
  design?: string;
  acceptance_criteria?: string;
  labels?: string[];
  parent?: string;
  created_at?: string;
  updated_at?: string;
  closed_at?: string;
  dependencies?: BeadDependency[];
}
export interface BeadsPayload {
  source: string;
  issues: Bead[];
  error?: string;
}
export interface OpenSpecChangeRaw {
  name: string;
  archived: boolean;
  proposal: string;
  tasks: string;
  design: string;
  specs: Record<string, string>;
}
export interface OpenSpecPayload {
  source: string;
  changes: OpenSpecChangeRaw[];
  specs: Record<string, string>;
}
export interface InkPayload {
  source: string;
  root: string;
  files: Record<string, string>;
}
export interface DevDataSnapshot {
  generatedAt: string;
  beads: BeadsPayload;
  openspec: OpenSpecPayload;
  ink: InkPayload;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStringRecord = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.values(v).every((x) => typeof x === 'string');

export function asBeadsPayload(v: unknown): BeadsPayload | null {
  if (!isRecord(v) || !Array.isArray(v.issues)) return null;
  const issues = v.issues.filter(
    (i): i is Bead => isRecord(i) && typeof i.id === 'string' && typeof i.title === 'string',
  );
  return {
    source: typeof v.source === 'string' ? v.source : 'beads',
    issues,
    ...(typeof v.error === 'string' ? { error: v.error } : {}),
  };
}

export function asOpenSpecPayload(v: unknown): OpenSpecPayload | null {
  if (!isRecord(v) || !Array.isArray(v.changes)) return null;
  const changes = v.changes.filter(
    (c): c is OpenSpecChangeRaw => isRecord(c) && typeof c.name === 'string' && isStringRecord(c.specs),
  );
  return {
    source: typeof v.source === 'string' ? v.source : 'openspec',
    changes,
    specs: isStringRecord(v.specs) ? v.specs : {},
  };
}

export function asInkPayload(v: unknown): InkPayload | null {
  if (!isRecord(v) || !isStringRecord(v.files)) return null;
  return {
    source: typeof v.source === 'string' ? v.source : 'ink',
    root: typeof v.root === 'string' ? v.root : '',
    files: v.files,
  };
}

// ---------------------------------------------------------------------------
// Beads
// ---------------------------------------------------------------------------

export const BEAD_STATUSES = ['in_progress', 'open', 'blocked', 'deferred', 'closed'] as const;

export interface BeadView extends Bead {
  /** Ids this bead waits on (dependency type `blocks`). */
  blockedBy: string[];
  /** Ids waiting on this bead. */
  blocks: string[];
  children: string[];
}

/** Adds blocked-by / blocks / children lists computed from the dependency rows. */
export function indexBeads(issues: readonly Bead[]): BeadView[] {
  const views = new Map<string, BeadView>();
  for (const b of issues) views.set(b.id, { ...b, blockedBy: [], blocks: [], children: [] });
  for (const b of issues) {
    for (const d of b.dependencies ?? []) {
      if (d.issue_id !== b.id) continue;
      if (d.type === 'parent-child') {
        views.get(d.depends_on_id)?.children.push(b.id);
        continue;
      }
      if (d.type !== 'blocks') continue;
      views.get(b.id)?.blockedBy.push(d.depends_on_id);
      views.get(d.depends_on_id)?.blocks.push(b.id);
    }
  }
  return [...views.values()];
}

export interface BeadFilter {
  text: string;
  type: string;
}

export function filterBeads(beads: readonly BeadView[], f: BeadFilter): BeadView[] {
  const q = f.text.trim().toLowerCase();
  return beads.filter((b) => {
    if (f.type && (b.issue_type ?? '') !== f.type) return false;
    if (!q) return true;
    return [b.id, b.title, b.description ?? '', b.notes ?? ''].some((s) => s.toLowerCase().includes(q));
  });
}

/** Groups by status in board order; unknown statuses go last. Each group is sorted by priority, then id. */
export function groupBeads(beads: readonly BeadView[]): [string, BeadView[]][] {
  const groups = new Map<string, BeadView[]>();
  for (const s of BEAD_STATUSES) groups.set(s, []);
  for (const b of beads) {
    const s = b.status ?? 'open';
    const list = groups.get(s) ?? [];
    list.push(b);
    groups.set(s, list);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.id.localeCompare(b.id));
  }
  return [...groups.entries()];
}

// ---------------------------------------------------------------------------
// OpenSpec
// ---------------------------------------------------------------------------

export interface SpecScenario {
  name: string;
  body: string;
}
export interface SpecRequirement {
  name: string;
  /** `ADDED`, `MODIFIED`, `REMOVED`, `RENAMED` for change deltas; '' for current specs. */
  op: string;
  body: string;
  scenarios: SpecScenario[];
}
export interface TaskSection {
  title: string;
  done: number;
  total: number;
}
export interface TaskCount {
  done: number;
  total: number;
  sections: TaskSection[];
}

/** Parses `### Requirement:` and `#### Scenario:` headings; the `## X Requirements` heading sets `op`. */
export function parseSpecMarkdown(md: string): SpecRequirement[] {
  const out: SpecRequirement[] = [];
  let op = '';
  let req: SpecRequirement | null = null;
  let sc: SpecScenario | null = null;
  const body: string[] = [];
  const flush = () => {
    const text = body.join('\n').trim();
    body.length = 0;
    if (sc) sc.body = text;
    else if (req) req.body = text;
  };
  for (const line of md.split(/\r?\n/)) {
    const h2 = /^##\s+(\w+)\s+Requirements\s*$/i.exec(line);
    const h3 = /^###\s+Requirement:\s*(.+?)\s*$/.exec(line);
    const h4 = /^####\s+Scenario:\s*(.+?)\s*$/.exec(line);
    if (h2?.[1]) {
      flush();
      op = h2[1].toUpperCase();
      req = null;
      sc = null;
    } else if (h3?.[1]) {
      flush();
      req = { name: h3[1], op, body: '', scenarios: [] };
      sc = null;
      out.push(req);
    } else if (h4?.[1] && req) {
      flush();
      sc = { name: h4[1], body: '' };
      req.scenarios.push(sc);
    } else if (/^#{1,2}\s/.test(line)) {
      flush();
      sc = null;
      req = null;
    } else body.push(line);
  }
  flush();
  return out;
}

/** Counts `- [x]` and `- [ ]` checkboxes, overall and per `##` section. */
export function parseTasks(md: string): TaskCount {
  const sections: TaskSection[] = [];
  let cur: TaskSection | null = null;
  let done = 0;
  let total = 0;
  for (const line of md.split(/\r?\n/)) {
    const head = /^#{1,3}\s+(.+?)\s*$/.exec(line);
    if (head?.[1]) {
      cur = { title: head[1], done: 0, total: 0 };
      sections.push(cur);
      continue;
    }
    const box = /^\s*[-*]\s+\[([ xX])\]/.exec(line);
    if (!box) continue;
    const ok = box[1] !== ' ';
    total++;
    if (ok) done++;
    if (!cur) {
      cur = { title: '(tasks)', done: 0, total: 0 };
      sections.push(cur);
    }
    cur.total++;
    if (ok) cur.done++;
  }
  return { done, total, sections: sections.filter((s) => s.total > 0) };
}

/** A one-line summary: the first `# ` heading, else the first paragraph line under `## Why`. */
export function proposalSummary(md: string): string {
  const lines = md.split(/\r?\n/);
  const h1 = lines.find((l) => /^#\s+\S/.test(l));
  if (h1) return h1.replace(/^#\s+/, '').trim();
  const why = lines.findIndex((l) => /^##\s+Why\b/i.test(l));
  const from = why >= 0 ? why + 1 : 0;
  for (const l of lines.slice(from)) {
    const t = l.trim();
    if (t && !t.startsWith('#')) return t.length > 160 ? `${t.slice(0, 157)}...` : t;
  }
  return '';
}

export interface OpenSpecCapability {
  name: string;
  requirements: SpecRequirement[];
}
export interface OpenSpecChangeView {
  name: string;
  archived: boolean;
  summary: string;
  tasks: TaskCount;
  capabilities: OpenSpecCapability[];
}
export interface OpenSpecView {
  changes: OpenSpecChangeView[];
  current: OpenSpecCapability[];
}

const caps = (specs: Record<string, string>): OpenSpecCapability[] =>
  Object.keys(specs)
    .sort()
    .map((name) => ({ name, requirements: parseSpecMarkdown(specs[name] ?? '') }));

export function buildOpenSpecView(p: OpenSpecPayload): OpenSpecView {
  return {
    changes: p.changes.map((c) => ({
      name: c.name,
      archived: c.archived,
      summary: proposalSummary(c.proposal),
      tasks: parseTasks(c.tasks),
      capabilities: caps(c.specs),
    })),
    current: caps(p.specs),
  };
}

// ---------------------------------------------------------------------------
// Ink knot / stitch graph (light parse of the .ink sources)
// ---------------------------------------------------------------------------

export type InkNodeKind = 'root' | 'knot' | 'stitch' | 'function';
export type InkEdgeKind = 'divert' | 'choice' | 'tunnel' | 'thread';

export interface InkNode {
  /** `knot` or `knot.stitch`; `<file>` for top-level content before the first knot. */
  id: string;
  kind: InkNodeKind;
  knot: string;
  file: string;
  line: number;
  text: string[];
  choices: string[];
  speakers: string[];
}
export interface InkEdge {
  from: string;
  to: string;
  kind: InkEdgeKind;
}
export interface InkGraph {
  nodes: InkNode[];
  edges: InkEdge[];
  /** Divert targets that name no knot or stitch (variables, typos). */
  unresolved: string[];
}

const KNOT = /^\s*={2,}\s*(function\s+)?([A-Za-z_]\w*)/;
const STITCH = /^\s*=(?!=)\s*([A-Za-z_]\w*)/;
const DIVERT = /(->->|<-|->)\s*([A-Za-z_][\w.]*)?/g;
const BUILTIN = new Set(['END', 'DONE']);

function stripTags(s: string): string {
  return s.replace(/#[^#]*/g, '').trim();
}

function choiceLabel(rest: string): string {
  const br = /\[([^\]]*)\]/.exec(rest);
  const raw = br?.[1] ?? rest.replace(/->.*$/, '');
  return stripTags(raw).replace(/^\(\w+\)\s*/, '');
}

/** Builds the knot/stitch graph from `{ fileName: inkText }`. Deterministic: files in name order. */
export function buildInkGraph(files: Record<string, string>): InkGraph {
  const nodes = new Map<string, InkNode>();
  const raw: { from: string; knot: string; target: string; kind: InkEdgeKind }[] = [];
  for (const file of Object.keys(files).sort()) {
    const src = (files[file] ?? '').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));
    let knot = '';
    let cur: InkNode | null = null;
    const lines = src.split(/\r?\n/);
    lines.forEach((full, i) => {
      const line = full.replace(/(^|[^:])\/\/.*$/, '$1');
      const k = KNOT.exec(line);
      if (k?.[2]) {
        knot = k[2];
        cur = {
          id: knot,
          kind: k[1] ? 'function' : 'knot',
          knot,
          file,
          line: i + 1,
          text: [],
          choices: [],
          speakers: [],
        };
        nodes.set(cur.id, cur);
        return;
      }
      const st = STITCH.exec(line);
      if (st?.[1] && knot) {
        cur = {
          id: `${knot}.${st[1]}`,
          kind: 'stitch',
          knot,
          file,
          line: i + 1,
          text: [],
          choices: [],
          speakers: [],
        };
        nodes.set(cur.id, cur);
        return;
      }
      const t = line.trim();
      if (!t) return;
      if (!cur) {
        const rootId = `<${file}>`;
        cur = nodes.get(rootId) ?? {
          id: rootId,
          kind: 'root',
          knot: '',
          file,
          line: i + 1,
          text: [],
          choices: [],
          speakers: [],
        };
        nodes.set(rootId, cur);
      }
      const node: InkNode = cur;
      const isChoice = /^[*+]/.test(t);
      for (const m of line.matchAll(DIVERT)) {
        const target = m[2];
        if (!target || BUILTIN.has(target)) continue;
        const kind: InkEdgeKind =
          m[1] === '<-' ? 'thread' : m[1] === '->->' ? 'tunnel' : isChoice ? 'choice' : 'divert';
        raw.push({ from: node.id, knot, target, kind });
      }
      const sp = /#\s*speaker:\s*([\w-]+)/.exec(t);
      if (sp?.[1] && !node.speakers.includes(sp[1])) node.speakers.push(sp[1]);
      if (isChoice) {
        const label = choiceLabel(t.replace(/^([*+]\s*)+/, ''));
        if (label) node.choices.push(label);
        return;
      }
      if (/^(~|VAR\b|CONST\b|LIST\b|INCLUDE\b|EXTERNAL\b|TODO\b|->|<-|\{|\}|#)/.test(t)) return;
      const content = stripTags(t.replace(/^(-(?!>)\s*)+/, '')).replace(/\s*->.*$/, '');
      if (content && !/:\s*$/.test(content)) node.text.push(content);
    });
  }

  const edges: InkEdge[] = [];
  const seen = new Set<string>();
  const unresolved = new Set<string>();
  for (const r of raw) {
    let to: string | null = null;
    if (r.target.includes('.')) {
      const kn = r.target.split('.')[0] ?? '';
      if (nodes.has(r.target)) to = r.target;
      else if (nodes.has(kn)) to = kn;
    } else if (r.knot && nodes.has(`${r.knot}.${r.target}`)) to = `${r.knot}.${r.target}`;
    else if (nodes.has(r.target)) to = r.target;
    if (!to) {
      unresolved.add(r.target);
      continue;
    }
    const key = `${r.from}>${to}>${r.kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ from: r.from, to, kind: r.kind });
  }
  return { nodes: [...nodes.values()], edges, unresolved: [...unresolved].sort() };
}

/** Node ids matching a case-insensitive query in id, text lines or choices. */
export function searchInk(graph: InkGraph, query: string): Set<string> {
  const q = query.trim().toLowerCase();
  const out = new Set<string>();
  if (!q) return out;
  for (const n of graph.nodes) {
    if (n.id.toLowerCase().includes(q) || [...n.text, ...n.choices].some((s) => s.toLowerCase().includes(q)))
      out.add(n.id);
  }
  return out;
}
