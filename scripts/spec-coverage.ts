#!/usr/bin/env node
/**
 * Which test proves which scenario of `openspec/specs/`, ordered by the priority of the capability.
 *
 *   npm run spec:coverage                     totals per priority and every open scenario of P0 and P1
 *   npm run spec:coverage -- damage-model     every requirement and scenario of one capability
 *   npm run spec:coverage -- --open           every open scenario
 *
 * A scenario is proven when the title of a test names it, or when a row of a `verification.md` names it
 * together with a test file that still exists. A scenario with a `scenario-id` has a title others share, so
 * only its id counts. Where the title of a test says it differently, a comment `// Scenario: <title or id>`
 * above the test makes the link. Priorities are in `engineering/spec-priorities.json`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { extractScenarioIdAndTitle } from './spec-trace-check.ts';

export const PRIORITIES = ['P0', 'P1', 'P2', 'P3'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface ScenarioProof {
  readonly requirement: string;
  readonly scenario: string;
  /** Test files that prove it. Empty: open. */
  readonly tests: readonly string[];
}

export interface CapabilityCoverage {
  readonly capability: string;
  readonly priority: Priority | null;
  readonly scenarios: readonly ScenarioProof[];
}

const TEST_FILE = /tests\/[\w./-]+\.(?:test|spec|bench)\.ts/g;
/** `test('title'`, `it.each(...)('title'`, `describe("title"`, and a comment `Scenario: title`. */
const TITLES =
  /\b(?:test|it|describe)(?:\.\w+)*(?:\([^'"`]*\))?\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`)|\bScenario: (.+)/g;

export const normalize = (text: string): string =>
  ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

function files(dir: string, accept: (file: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((file) => path.join(dir, file))
    .filter(accept);
}

export function readPriorities(cwd: string): Map<string, Priority> {
  const file = path.join(cwd, 'engineering/spec-priorities.json');
  const lists = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<Priority, string[]>;
  const result = new Map<string, Priority>();
  for (const priority of PRIORITIES)
    for (const capability of lists[priority]) {
      if (result.has(capability)) throw new Error(`${capability} has two priorities`);
      result.set(capability, priority);
    }
  return result;
}

export function specCoverage(cwd = process.cwd()): CapabilityCoverage[] {
  const relative = (file: string) => path.relative(cwd, file).split(path.sep).join('/');
  const titles: { file: string; text: string }[] = [];
  for (const file of files(path.join(cwd, 'tests'), (f) => /\.(?:test|spec|bench)\.ts$/.test(f)))
    for (const match of fs.readFileSync(file, 'utf8').matchAll(TITLES))
      titles.push({ file: relative(file), text: normalize(match.slice(1).find((m) => m) ?? '') });

  const rows: { text: string; tests: string[] }[] = [];
  for (const file of files(path.join(cwd, 'openspec/changes'), (f) => f.endsWith('verification.md')))
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.startsWith('|')) continue;
      const tests = [...new Set(line.match(TEST_FILE) ?? [])].filter((t) => fs.existsSync(path.join(cwd, t)));
      if (tests.length > 0) rows.push({ text: normalize(line.split('|')[1] ?? ''), tests });
    }

  const priorities = readPriorities(cwd);
  const prove = (scenario: string): string[] => {
    const wanted = normalize(scenario);
    const found = titles.filter((t) => t.text.includes(wanted)).map((t) => t.file);
    const listed =
      found.length > 0 ? found : rows.filter((r) => r.text.includes(wanted)).flatMap((r) => r.tests);
    return [...new Set(listed)];
  };
  return files(path.join(cwd, 'openspec/specs'), (f) => f.endsWith('spec.md'))
    .map((file) => {
      const capability = path.basename(path.dirname(file));
      const scenarios: ScenarioProof[] = [];
      let requirement = '';
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        requirement = /^### Requirement: (.+)/.exec(line)?.[1] ?? requirement;
        const heading = /^#### Scenario: (.+)/.exec(line)?.[1];
        if (!heading) continue;
        const { id, title } = extractScenarioIdAndTitle(heading);
        scenarios.push({ requirement, scenario: id ? `${title} (${id})` : title, tests: prove(id ?? title) });
      }
      return { capability, priority: priorities.get(capability) ?? null, scenarios };
    })
    .sort((a, b) => `${a.priority}${a.capability}`.localeCompare(`${b.priority}${b.capability}`));
}

export const openScenarios = (c: CapabilityCoverage) => c.scenarios.filter((s) => s.tests.length === 0);

function report(args: readonly string[]): string {
  const all = specCoverage();
  const one = all.find((c) => args.includes(c.capability));
  const lines: string[] = [];
  if (one) {
    lines.push(`${one.capability} (${one.priority})`);
    let last = '';
    for (const s of one.scenarios) {
      if (s.requirement !== last) lines.push(`  ${s.requirement}`);
      last = s.requirement;
      lines.push(`    ${s.tests.length > 0 ? '[x]' : '[ ]'} ${s.scenario}  ${s.tests.join(', ')}`);
    }
    return lines.join('\n');
  }
  for (const priority of PRIORITIES) {
    const group = all.filter((c) => c.priority === priority);
    const total = group.reduce((sum, c) => sum + c.scenarios.length, 0);
    const open = group.reduce((sum, c) => sum + openScenarios(c).length, 0);
    lines.push(`${priority}: ${group.length} capabilities, ${total} scenarios, ${open} without a test`);
  }
  const listed = all.filter((c) => args.includes('--open') || c.priority === 'P0' || c.priority === 'P1');
  for (const c of listed)
    for (const s of openScenarios(c)) lines.push(`  ${c.priority} ${c.capability}: ${s.scenario}`);
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(report(process.argv.slice(2)));
