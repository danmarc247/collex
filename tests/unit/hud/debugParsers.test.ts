import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  asBeadsPayload,
  asInkPayload,
  asOpenSpecPayload,
  buildInkGraph,
  buildOpenSpecView,
  filterBeads,
  groupBeads,
  indexBeads,
  parseSpecMarkdown,
  parseTasks,
  proposalSummary,
  searchInk,
} from '../../../src/game/hud/debug/parsers';

const SPEC = `## ADDED Requirements

### Requirement: Tactical intent
Enemies pick an intent.

#### Scenario: Boss surge
- **WHEN** hp < 45 %
- **THEN** surge

#### Scenario: Lone runner
- **THEN** advance

## MODIFIED Requirements

### Requirement: Cadence
Every 8 steps.

#### Scenario: Held
- held
`;

describe('OpenSpec parser', () => {
  test('requirements carry their delta op and scenarios', () => {
    const reqs = parseSpecMarkdown(SPEC);
    expect(reqs.map((r) => [r.op, r.name, r.scenarios.length])).toEqual([
      ['ADDED', 'Tactical intent', 2],
      ['MODIFIED', 'Cadence', 1],
    ]);
    expect(reqs[0]?.body).toBe('Enemies pick an intent.');
    expect(reqs[0]?.scenarios[0]?.body).toContain('surge');
  });

  test('current specs without a delta heading have an empty op', () => {
    const reqs = parseSpecMarkdown('# HUD\n\n### Requirement: Bars\nx\n#### Scenario: Full\ny\n');
    expect(reqs).toHaveLength(1);
    expect(reqs[0]?.op).toBe('');
  });

  test('task checkboxes are counted overall and per section', () => {
    const t = parseTasks('## 1. A\n- [x] 1.1 a\n- [ ] 1.2 b\n## 2. B\n- [X] 2.1 c\n\n## 3. Empty\n');
    expect([t.done, t.total]).toEqual([2, 3]);
    expect(t.sections.map((s) => `${s.title}:${s.done}/${s.total}`)).toEqual(['1. A:1/2', '2. B:1/1']);
  });

  test('proposal summary takes the H1, else the first line under Why', () => {
    expect(proposalSummary('# Title here\n## Why\nbecause')).toBe('Title here');
    expect(proposalSummary('## Why\n\nBecause enemies stand still.\n## What')).toBe(
      'Because enemies stand still.',
    );
  });

  test('view builds change -> capability -> requirement', () => {
    const p = asOpenSpecPayload({
      source: 't',
      changes: [
        {
          name: 'c1',
          archived: false,
          proposal: '## Why\nX',
          tasks: '- [x] a',
          design: '',
          specs: { tactics: SPEC },
        },
      ],
      specs: {},
    });
    expect(p).not.toBeNull();
    const v = buildOpenSpecView(p ?? { source: '', changes: [], specs: {} });
    expect(v.changes[0]?.capabilities[0]?.requirements[1]?.name).toBe('Cadence');
    expect(v.changes[0]?.tasks.total).toBe(1);
  });

  test('payload guards reject junk', () => {
    expect(asOpenSpecPayload(null)).toBeNull();
    expect(asInkPayload({ files: { a: 1 } })).toBeNull();
    expect(asBeadsPayload({ issues: [{ id: 'a' }, { id: 'b', title: 'B' }] })?.issues).toHaveLength(1);
  });
});

describe('Beads grouping', () => {
  const beads = indexBeads([
    { id: 'x-1', title: 'Parent', status: 'open', priority: 2, issue_type: 'epic' },
    {
      id: 'x-2',
      title: 'Child task',
      status: 'open',
      priority: 0,
      issue_type: 'task',
      dependencies: [
        { issue_id: 'x-2', depends_on_id: 'x-1', type: 'parent-child' },
        { issue_id: 'x-2', depends_on_id: 'x-3', type: 'blocks' },
      ],
    },
    { id: 'x-3', title: 'Blocker', status: 'in_progress', priority: 1, issue_type: 'bug', notes: 'needle' },
  ]);

  test('blocked-by, blocks and children come from dependency rows', () => {
    const by = new Map(beads.map((b) => [b.id, b]));
    expect(by.get('x-2')?.blockedBy).toEqual(['x-3']);
    expect(by.get('x-3')?.blocks).toEqual(['x-2']);
    expect(by.get('x-1')?.children).toEqual(['x-2']);
  });

  test('groups follow board order and sort by priority', () => {
    const groups = groupBeads(beads);
    expect(groups[0]?.[0]).toBe('in_progress');
    expect(groups[1]?.[1].map((b) => b.id)).toEqual(['x-2', 'x-1']);
  });

  test('filter by type and text (notes included)', () => {
    expect(filterBeads(beads, { text: '', type: 'bug' }).map((b) => b.id)).toEqual(['x-3']);
    expect(filterBeads(beads, { text: 'NEEDLE', type: '' }).map((b) => b.id)).toEqual(['x-3']);
  });
});

const INK = {
  'main.ink': `INCLUDE a.ink
-> start
`,
  'a.ink': `// comment -> nowhere
=== start
Hello there. #speaker:k04 #line:a1
* [Go left #line:a2] -> left
* [Go deep] -> other.deep
- Then on. -> menu

= menu
+ [Again] -> menu
+ [Leave] -> END
~ x = 1

=== left
Left side.
<- threaded
-> tunnel_knot ->
-> missing_target

=== other
= deep
Deep text.

=== threaded
Thread.
=== tunnel_knot
->->
=== function helper(x)
~ return x
`,
};

describe('Ink graph builder', () => {
  const g = buildInkGraph(INK);
  const ids = g.nodes.map((n) => n.id);

  test('knots, stitches, functions and file roots become nodes', () => {
    expect(ids).toEqual(
      expect.arrayContaining(['start', 'start.menu', 'left', 'other', 'other.deep', 'helper', '<main.ink>']),
    );
    expect(g.nodes.find((n) => n.id === 'helper')?.kind).toBe('function');
    expect(g.nodes.find((n) => n.id === 'start.menu')?.kind).toBe('stitch');
  });

  test('text and choices are read without tags', () => {
    const start = g.nodes.find((n) => n.id === 'start');
    expect(start?.text).toEqual(['Hello there.', 'Then on.']);
    expect(start?.choices).toEqual(['Go left', 'Go deep']);
    expect(start?.speakers).toEqual(['k04']);
  });

  test('diverts resolve local stitches, dotted paths, threads and tunnels', () => {
    const e = (from: string, to: string) => g.edges.find((x) => x.from === from && x.to === to)?.kind;
    expect(e('start', 'left')).toBe('choice');
    expect(e('start', 'other.deep')).toBe('choice');
    expect(e('start', 'start.menu')).toBe('divert');
    expect(e('start.menu', 'start.menu')).toBe('choice');
    expect(e('left', 'threaded')).toBe('thread');
    expect(e('<main.ink>', 'start')).toBe('divert');
    expect(e('left', 'tunnel_knot')).toBe('divert');
    expect(g.unresolved).toEqual(['missing_target']);
    expect(g.edges.some((x) => x.to === 'END')).toBe(false);
  });

  test('search matches id, text and choices', () => {
    expect([...searchInk(g, 'deep text')]).toEqual(['other.deep']);
    expect(searchInk(g, 'go left').has('start')).toBe(true);
    expect(searchInk(g, '  ').size).toBe(0);
  });

  test('the real story parses into a connected graph', () => {
    const dir = join(__dirname, '../../../story');
    const files: Record<string, string> = {};
    for (const f of readdirSync(dir)) if (f.endsWith('.ink')) files[f] = readFileSync(join(dir, f), 'utf8');
    const real = buildInkGraph(files);
    expect(real.nodes.length).toBeGreaterThan(20);
    expect(real.edges.length).toBeGreaterThan(10);
    expect(real.nodes.some((n) => n.id === 'chapter_02.ch02_menu')).toBe(true);
  });
});
