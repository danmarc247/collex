// Dev-only data for the in-game debug view (Beads, OpenSpec, ink sources).
//
//   GET /__dev/beads     bd issues: open, in_progress, blocked, deferred, plus the 40 most recently closed
//   GET /__dev/openspec  raw markdown of openspec/changes/* and openspec/specs/* (parsed in the page)
//   GET /__dev/ink       raw text of story/*.ink (parsed in the page)
//
// Live endpoints are development-only. DEVDATA_SNAPSHOT=1 emits a fresh internal
// snapshot directly into the build output. Never publish an internal build.
//
// Safety: no request input reaches the file system or a process. `bd` runs through execFile with fixed
// argument lists, files are read only from three fixed folders, names are filtered to plain file names,
// and each result is cached for a few seconds.
import { execFile } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STORY_DIR = join(ROOT, 'story');
const CHANGES_DIR = join(ROOT, 'openspec', 'changes');
const SPECS_DIR = join(ROOT, 'openspec', 'specs');
const SNAPSHOT_FILE = 'dev/devdata.json';
const CACHE_MS = 4000;
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_FILE_BYTES = 512 * 1024;

/** Keeps only the fields the debug view shows. */
const BEAD_FIELDS = [
  'id',
  'title',
  'issue_type',
  'priority',
  'status',
  'description',
  'notes',
  'design',
  'acceptance_criteria',
  'labels',
  'parent',
  'created_at',
  'updated_at',
  'closed_at',
  'dependency_count',
  'dependent_count',
];

function runBd(args) {
  return new Promise((ok) => {
    execFile(
      'npx',
      ['bd', ...args],
      { cwd: ROOT, timeout: 30000, maxBuffer: 32 * 1024 * 1024, env: process.env },
      (err, stdout) => {
        if (err) return ok({ error: String(err.message ?? err).slice(0, 300), rows: [] });
        try {
          const parsed = JSON.parse(stdout);
          ok({ rows: Array.isArray(parsed) ? parsed : [] });
        } catch {
          ok({ error: 'bd printed no JSON', rows: [] });
        }
      },
    );
  });
}

function pickBead(row) {
  const out = {};
  for (const k of BEAD_FIELDS) if (row[k] !== undefined && row[k] !== null) out[k] = row[k];
  if (Array.isArray(row.dependencies)) {
    out.dependencies = row.dependencies.map((d) => ({
      issue_id: String(d.issue_id ?? ''),
      depends_on_id: String(d.depends_on_id ?? ''),
      type: String(d.type ?? ''),
    }));
  }
  return out;
}

export async function collectBeads() {
  const active = await runBd([
    'list',
    '--json',
    '--flat',
    '--limit',
    '0',
    '--status',
    'open,in_progress,blocked,deferred',
  ]);
  const closed = await runBd([
    'list',
    '--json',
    '--flat',
    '--limit',
    '40',
    '--status',
    'closed',
    '--sort',
    'closed',
  ]);
  const seen = new Set();
  const issues = [];
  for (const row of [...active.rows, ...closed.rows]) {
    if (!row || typeof row.id !== 'string' || seen.has(row.id)) continue;
    seen.add(row.id);
    issues.push(pickBead(row));
  }
  const error = active.error ?? closed.error;
  return { source: 'bd list --json', issues, ...(error ? { error } : {}) };
}

function readText(file) {
  try {
    if (!existsSync(file) || statSync(file).size > MAX_FILE_BYTES) return null;
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function listDirs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && SAFE_NAME.test(d.name))
    .map((d) => d.name)
    .sort();
}

/** { capability: spec.md text } for one specs/ folder. */
function readSpecs(dir) {
  const specs = {};
  for (const cap of listDirs(dir)) {
    const text = readText(join(dir, cap, 'spec.md'));
    if (text !== null) specs[cap] = text;
  }
  return specs;
}

function readChange(dir, name, archived) {
  const base = join(dir, name);
  return {
    name,
    archived,
    proposal: readText(join(base, 'proposal.md')) ?? '',
    tasks: readText(join(base, 'tasks.md')) ?? '',
    design: readText(join(base, 'design.md')) ?? '',
    specs: readSpecs(join(base, 'specs')),
  };
}

export function collectOpenSpec() {
  const changes = [];
  for (const name of listDirs(CHANGES_DIR)) {
    if (name === 'archive') continue;
    changes.push(readChange(CHANGES_DIR, name, false));
  }
  const archiveDir = join(CHANGES_DIR, 'archive');
  for (const name of listDirs(archiveDir)) changes.push(readChange(archiveDir, name, true));
  return { source: 'openspec/', changes, specs: readSpecs(SPECS_DIR) };
}

export function collectInk() {
  const files = {};
  if (existsSync(STORY_DIR)) {
    for (const name of readdirSync(STORY_DIR).sort()) {
      if (!name.endsWith('.ink') || !SAFE_NAME.test(name)) continue;
      const text = readText(join(STORY_DIR, name));
      if (text !== null) files[name] = text;
    }
  }
  return { source: 'story/*.ink', root: 'collex.ink', files };
}

const COLLECTORS = { beads: collectBeads, openspec: collectOpenSpec, ink: collectInk };

export async function collectAll() {
  return {
    generatedAt: new Date().toISOString(),
    beads: await collectBeads(),
    openspec: collectOpenSpec(),
    ink: collectInk(),
  };
}

export function devDataPlugin(collectSnapshot = collectAll) {
  const cache = new Map();
  const enabled = process.env.DEVDATA_SNAPSHOT === '1';
  let config;
  return {
    name: 'collex-devdata',
    config() {
      return {
        build: { copyPublicDir: false },
        define: { 'import.meta.env.COLLEX_DEV_SNAPSHOT': JSON.stringify(enabled) },
      };
    },
    configResolved(resolved) {
      config = resolved;
    },
    // Vite empties the output in its pre-renderStart hook. Filter at copy time
    // so even legacy snapshots in public/dev never enter a release artifact.
    renderStart(options) {
      if (config.command !== 'build' || !config.build.write) return;
      const out = resolve(config.root, options.dir ?? config.build.outDir);
      const excluded = ['dev', 'assets/project.json'];
      for (const path of excluded) {
        if (existsSync(join(out, path)))
          throw new Error(`Clean stale build output before packaging: ${path}`);
      }
      if (!config.publicDir || !existsSync(config.publicDir)) return;
      const blocked = new Set(excluded.map((path) => join(config.publicDir, path)));
      // Follows links: a linked assets folder would let the build write into its source.
      cpSync(config.publicDir, out, {
        recursive: true,
        dereference: true,
        filter: (path) => !blocked.has(path),
      });
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? '';
        if (!url.startsWith('/__dev/')) return next();
        const key = url.slice('/__dev/'.length).split(/[?#]/)[0];
        if (req.method !== 'GET' || !Object.hasOwn(COLLECTORS, key)) {
          res.statusCode = 404;
          res.end('not found');
          return;
        }
        const hit = cache.get(key);
        const now = Date.now();
        let body;
        if (hit && now - hit.at < CACHE_MS) body = hit.body;
        else {
          body = JSON.stringify(await COLLECTORS[key]());
          cache.set(key, { at: now, body });
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    async buildStart() {
      if (config.command !== 'build' || !enabled) return;
      this.emitFile({
        type: 'asset',
        fileName: SNAPSHOT_FILE,
        source: JSON.stringify(await collectSnapshot()),
      });
    },
  };
}
