import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

function vocabulary() {
  return (
    read('docs/agentic-engineering.md')
      .split('## 12. Verb-Based Workflow Routing')[1]
      ?.split('\n')
      .filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith('| Intent '))
      .map((line) => {
        const [, verb = '', de = '', tool = '', operation = ''] = line.split('|').map((v) => v.trim());
        return { verb, aliases: [verb.toLowerCase(), ...de.split(',')], tool, operation };
      }) ?? []
  );
}

export function route(request: string) {
  const rows = vocabulary();
  const result = [];
  for (const clause of request.toLowerCase().split(/[,;.\n]|\b(?:and|then|und|dann|danach|but|aber)\b/u)) {
    if (/\b(?:no|never|not|nicht|kein\w*|without|ohne)\b|don['’]t/u.test(clause)) continue;
    for (const word of clause.match(/[\p{L}-]+/gu) ?? []) {
      const named = rows.find((r) => r.tool.toLowerCase() === word && word.includes('-'));
      const item =
        named ??
        rows.find(
          (r) =>
            r.aliases.includes(word) ||
            [
              `${r.aliases[0]}ing`,
              `${r.verb.toLowerCase().replace(/e$/, '')}ing`,
              `${r.aliases[0]}s`,
            ].includes(word),
        );
      if (!item) continue;
      if (named) {
        result.push({
          verb: 'Skill',
          tool: named.tool,
          operation: 'Follow the explicit request within its scope',
        });
        break;
      }
      let tool = item.tool;
      if (item.verb === 'Trace')
        tool = /spec|requirement|scenario|anforderung|szenario/.test(clause)
          ? 'verify-change'
          : 'analyze-impact';
      if (item.verb === 'Review' && /spec|proposal|entwurf/.test(clause)) tool = 'OpenSpec + Plannotator';
      if (item.verb === 'Optimize' && /schedule|order|reihenfolge/.test(clause)) tool = 'Beads';
      result.push({ verb: item.verb, tool, operation: item.operation });
      break;
    }
  }
  return result;
}

const decisions = 'docs/engineering/decisions';
export function recall(query: string) {
  const ids = new Set<string>();
  return fs
    .readdirSync(path.join(root, decisions))
    .sort()
    .flatMap((name) => {
      const id = /^(ADR-\d+)-.*\.md$/.exec(name)?.[1];
      if (!id) return [];
      if (ids.has(id)) throw Error(`Duplicate decision ${id}`);
      ids.add(id);
      const file = `${decisions}/${name}`;
      const content = read(file);
      const match = /^adr-\d+$/i.test(query)
        ? id === query.toUpperCase()
        : content.toLowerCase().includes(query.toLowerCase());
      return match ? [{ id, file, title: content.split('\n')[0] }] : [];
    });
}

type Claim = { id: string; paths: string[]; expired: boolean; actor?: string };
function clean(value: string) {
  const normalized = path.posix.normalize(value.replaceAll('\\', '/')).replace(/\/$/, '');
  if (
    !normalized ||
    normalized === '.' ||
    normalized.startsWith('..') ||
    path.isAbsolute(normalized) ||
    /^[A-Za-z]:|[*?,\n]/.test(normalized)
  )
    throw Error('Use literal repository paths or named resources');
  return normalized.toLowerCase();
}
export function conflicts(claims: Claim[], id: string, paths: string[]) {
  const owned = paths.map(clean);
  return claims.filter(
    (c) =>
      c.id !== id &&
      c.paths
        .map(clean)
        .some((p) => owned.some((q) => p === q || p.startsWith(`${q}/`) || q.startsWith(`${p}/`))),
  );
}
function bd(...args: string[]) {
  return execFileSync(path.join(root, 'node_modules/.bin/bd'), args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 << 20,
  });
}
function claims(): Claim[] {
  const rows: Array<{
    id: string;
    assignee?: string;
    metadata?: { owned_paths?: string };
    lease_expires_at?: string;
  }> = JSON.parse(bd('list', '--readonly', '--sandbox', '--status=in_progress', '--limit', '0', '--json'));
  return rows.map((i) => ({
    id: i.id,
    actor: i.assignee,
    paths: i.metadata?.owned_paths?.split(',') ?? [],
    expired: !!i.lease_expires_at && Date.parse(i.lease_expires_at) < Date.now(),
  }));
}

function executable(name: string) {
  return (process.env.PATH ?? '').split(path.delimiter).some((dir) => {
    try {
      fs.accessSync(path.join(dir, name), fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}
export function inventory() {
  const cli = Object.fromEntries(
    [
      'claude',
      'codex',
      'agy',
      'gemini',
      'cursor',
      'grok',
      'basic-memory',
      'plannotator',
      'playwright-cli',
      'mcp-agent-mail',
      'wt',
      'bv',
    ].map((name) => [name, executable(name)]),
  );
  const skills = fs
    .readdirSync(path.join(root, '.agents/skills'))
    .filter((name) => fs.existsSync(path.join(root, '.agents/skills', name, 'SKILL.md')));
  const invalid = skills.filter((name) => {
    const header = read(`.agents/skills/${name}/SKILL.md`).split('---')[1] ?? '';
    return (
      !header.includes(`name: ${name}\n`) ||
      !header.includes('description:') ||
      /^(?!name:|description:)[\w-]+:/m.test(header)
    );
  });
  const claude = path.join(root, '.claude/skills');
  return {
    cli,
    verbs: vocabulary().length,
    skills: skills.length,
    invalid,
    claudeImport: read('CLAUDE.md').trim() === '@AGENTS.md',
    sharedSkills:
      fs.existsSync(claude) && fs.realpathSync(claude) === fs.realpathSync(path.join(root, '.agents/skills')),
    instructions: read('AGENTS.md').length,
    decisions: recall('').length,
  };
}

function memory(mode: string, query: string) {
  if (!['index', 'search', 'mcp'].includes(mode)) throw Error('Use memory index, search or mcp');
  const dir = path.join(root, '.tools/memory');
  const index = path.join(dir, 'index');
  const env = {
    ...process.env,
    BASIC_MEMORY_CONFIG_DIR: path.join(dir, 'config'),
    BASIC_MEMORY_HOME: index,
    BASIC_MEMORY_CLOUD_MODE: 'false',
    BASIC_MEMORY_SYNC_CHANGES: 'false',
    BASIC_MEMORY_DEFAULT_SEARCH_TYPE: 'text',
    HF_HUB_OFFLINE: '1',
  };
  if (mode !== 'index' && !fs.existsSync(index))
    throw Error('Run npm run agent -- memory index to initialize this checkout');
  if (mode === 'index') {
    fs.mkdirSync(index, { recursive: true });
    for (const adr of recall('')) {
      const note = `# ${adr.id}\n\n${adr.title?.replace(/^# /, '')}\n\nSource file ${adr.file}\n`;
      fs.writeFileSync(path.join(index, `${adr.id}.md`), note);
    }
  }
  const args =
    mode === 'mcp'
      ? ['mcp', '--transport', 'stdio', '--project', 'main']
      : mode === 'index'
        ? ['reindex', '--search', '--project', 'main']
        : ['tool', 'search', query, '--project', 'main', '--mode', 'text', '--local'];
  const result = spawnSync('basic-memory', args, { cwd: dir, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

function main() {
  const [cmd, arg = '', ...rest] = process.argv.slice(2);
  if (cmd === 'memory') return memory(arg, rest.join(' '));
  if (cmd === 'route') return route([arg, ...rest].join(' '));
  if (cmd === 'recall') return recall([arg, ...rest].join(' '));
  if (cmd === 'inventory') return inventory();
  if (cmd === 'mcp-config')
    return {
      mcpServers: {
        'collex-memory': {
          command: process.execPath,
          args: [fileURLToPath(import.meta.url), 'memory', 'mcp'],
        },
      },
    };
  if (cmd === 'claims') return claims();
  if (!arg || !rest.length || arg.startsWith('-'))
    throw Error('Expected route, recall, inventory, memory, claims, check, reserve or handoff');
  const actor = process.env.BEADS_ACTOR;
  const current = claims();
  const clashes = conflicts(current, arg, cmd === 'handoff' ? [] : rest);
  if (cmd === 'check') return { clashes, unscoped: current.filter((c) => !c.paths.length) };
  if (!actor || !current.some((c) => c.actor === actor && c.id === arg && !c.expired))
    throw Error('An active claim matching BEADS_ACTOR is required');
  const guard = ['update', arg, '--if-assignee', actor, '--if-status', 'in_progress'];
  if (cmd === 'handoff')
    return bd(...guard, '--append-notes', rest.join(' '), '--unset-metadata', 'owned_paths');
  if (cmd !== 'reserve' || clashes.length) throw Error('Invalid command or overlapping reservation');
  bd(...guard, '--set-metadata', `owned_paths=${rest.map(clean).join(',')}`);
  const after = claims();
  if (conflicts(after, arg, rest).length)
    throw Error('Concurrent reservation detected. Pause for coordinator review.');
  return after.find((c) => c.id === arg);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = main();
  if (result !== undefined) console.log(JSON.stringify(result, null, 2));
}
