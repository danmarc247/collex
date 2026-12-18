// Compiles story/collex.ink (with its INCLUDEs) to public/story/collex.json using the inkjs compiler.
//
//   node scripts/story-build.mjs            lint, compile, write public/story/collex.json
//   node scripts/story-build.mjs --assign   first give every content line and choice that has no `#line:` tag a stable id
//   node scripts/story-build.mjs --check    lint and compile only, write nothing
//
// The module also exports its building blocks so the unit tests can use them.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Compiler, CompilerOptions, JsonFileHandler } from 'inkjs/full';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, '..');
export const STORY_DIR = join(ROOT, 'story');
export const OUT_FILE = join(ROOT, 'public', 'story', 'collex.json');
export const ROOT_FILE = 'collex.ink';

/** Reads every .ink file of the story folder into { name: text }. */
export function readSources(dir = STORY_DIR) {
  const files = {};
  for (const name of readdirSync(dir).sort()) {
    if (name.endsWith('.ink')) files[name] = readFileSync(join(dir, name), 'utf8');
  }
  return files;
}

/**
 * Compiles the story. Returns the JSON text plus every error and warning the compiler reported.
 * @param {Record<string, string>} files
 */
export function compileStory(files = readSources()) {
  const errors = [];
  const warnings = [];
  const handler = (message, type) => {
    // inkjs ErrorType: 0 author, 1 warning, 2 error
    if (type === 2) errors.push(message);
    else if (type === 1) warnings.push(message);
  };
  const source = files[ROOT_FILE];
  if (source === undefined) throw new Error(`missing ${ROOT_FILE}`);
  const options = new CompilerOptions(ROOT_FILE, [], true, handler, new JsonFileHandler(files));
  let json = '';
  try {
    json = new Compiler(source, options).Compile().ToJson() ?? '';
  } catch (err) {
    errors.push(String(err instanceof Error ? err.message : err));
  }
  return { json, errors, warnings };
}

/**
 * Classifies one source line: 'skip' (logic, comment, blank), 'content' (text the player sees) or 'choice'.
 * Authoring rules this relies on: choices always carry a [bracket] label; a branch header such as
 * `- else:` or `- friction > 20:` ends with a colon and has no tag; text lines never end with a colon.
 */
export function classify(raw) {
  const t = raw.trim();
  if (t === '' || t.startsWith('//')) return 'skip';
  if (/^(VAR|CONST|LIST|INCLUDE|EXTERNAL|TODO)\b/.test(t)) return 'skip';
  if (/^(~|===|==|=\s|->|<-|\}|#)/.test(t)) return 'skip';
  if (/^[*+]/.test(t)) {
    const rest = t.replace(/^([*+]\s*)+/, '');
    if (rest === '' || rest.startsWith('->')) return 'skip';
    return 'choice';
  }
  if (/^-(?!>)/.test(t)) {
    const rest = t.replace(/^(-(?!>)\s*)+/, '').trim();
    if (rest === '' || rest.startsWith('->')) return 'skip';
    if (!rest.includes('#') && /:\s*$/.test(rest)) return 'skip';
    return 'content';
  }
  if (t === '{' || (t.startsWith('{') && !t.includes('#') && /:\s*$/.test(t))) return 'skip';
  return 'content';
}

const LINE_TAG = /#line:([A-Za-z0-9_.-]+)/g;

/** All `#line:` ids of a source text, in order. */
export function lineIds(text) {
  return [...text.matchAll(LINE_TAG)].map((m) => m[1]);
}

/** Static lint: untagged content, untagged choices, malformed choices, duplicate ids. Returns problem strings. */
export function lintSources(files = readSources()) {
  const problems = [];
  const seen = new Map();
  for (const [name, text] of Object.entries(files)) {
    let inFunction = false;
    text.split('\n').forEach((raw, i) => {
      const where = `${name}:${i + 1}`;
      if (/^\s*==+/.test(raw)) inFunction = /^\s*==+\s*function\b/.test(raw);
      const kind = inFunction ? 'skip' : classify(raw);
      if (kind === 'skip') {
        return;
      }
      const ids = lineIds(raw);
      if (raw.replace(/\\\/\\\//g, '').includes('//'))
        problems.push(`${where}: unescaped // starts a comment inside a line`);
      if (kind === 'choice') {
        const open = raw.indexOf('[');
        const close = raw.indexOf(']', open);
        if (open < 0 || close < 0) {
          problems.push(`${where}: choice without a [label]`);
          return;
        }
        if (lineIds(raw.slice(open, close)).length !== 1)
          problems.push(`${where}: choice label has no #line: tag`);
        const after = raw
          .slice(close + 1)
          .replace(/#.*$/, '')
          .trim();
        if (after !== '' && lineIds(raw.slice(close + 1)).length !== 1)
          problems.push(`${where}: choice reply has no #line: tag`);
      } else if (ids.length !== 1) {
        problems.push(`${where}: content line has ${ids.length} #line: tags`);
      }
      for (const id of ids) {
        const first = seen.get(id);
        if (first) problems.push(`${where}: duplicate id ${id} (first at ${first})`);
        else seen.set(id, where);
      }
    });
  }
  return problems;
}

/** Gives every untagged content line and choice a stable id `<knot>_<nnn>`. Returns the changed files. */
export function assignIds(files = readSources()) {
  const counters = new Map();
  for (const text of Object.values(files)) {
    for (const id of lineIds(text)) {
      const m = /^(.*)_(\d+)$/.exec(id);
      if (m) counters.set(m[1], Math.max(counters.get(m[1]) ?? 0, Number(m[2])));
    }
  }
  const out = {};
  for (const [name, text] of Object.entries(files)) {
    let knot = name.replace(/\.ink$/, '');
    let inFunction = false;
    const lines = text.split('\n').map((raw) => {
      const k = /^\s*==+\s*(function\s+)?([A-Za-z0-9_]+)/.exec(raw);
      if (k?.[2]) {
        knot = k[2];
        inFunction = Boolean(k[1]);
        return raw;
      }
      const kind = inFunction ? 'skip' : classify(raw);
      if (kind === 'skip') return raw;
      const next = () => {
        const n = (counters.get(knot) ?? 0) + 1;
        counters.set(knot, n);
        return `#line:${knot}_${String(n).padStart(3, '0')}`;
      };
      if (kind === 'choice') {
        let line = raw;
        const open = line.indexOf('[');
        const close = line.indexOf(']', open);
        if (open >= 0 && close >= 0) {
          const after = line.slice(close + 1);
          if (after.replace(/#.*$/, '').trim() !== '' && lineIds(after).length === 0)
            line = `${line.trimEnd()} ${next()}`;
          if (lineIds(line.slice(open, close)).length === 0) {
            const label = line.slice(open + 1, close).trimEnd();
            line = `${line.slice(0, open + 1)}${label} ${next()}${line.slice(close)}`;
          }
        }
        return line;
      }
      if (lineIds(raw).length === 0) return `${raw.trimEnd()} ${next()}`;
      return raw;
    });
    const joined = lines.join('\n');
    if (joined !== text) out[name] = joined;
  }
  return out;
}

function main() {
  const args = new Set(process.argv.slice(2));
  let files = readSources();
  if (args.has('--assign')) {
    const changed = assignIds(files);
    for (const [name, text] of Object.entries(changed)) writeFileSync(join(STORY_DIR, name), text);
    files = { ...files, ...changed };
    console.log(`story: assigned ids in ${Object.keys(changed).length} file(s)`);
  }
  const problems = lintSources(files);
  const { json, errors, warnings } = compileStory(files);
  for (const p of problems) console.error(`lint: ${p}`);
  for (const e of errors) console.error(`error: ${e}`);
  for (const w of warnings) console.error(`warning: ${w}`);
  if (problems.length > 0 || errors.length > 0 || warnings.length > 0) {
    console.error('story: build failed');
    process.exit(1);
  }
  if (!args.has('--check')) {
    mkdirSync(dirname(OUT_FILE), { recursive: true });
    writeFileSync(OUT_FILE, json);
  }
  const total = Object.values(files).reduce((n, t) => n + t.split('\n').length, 0);
  console.log(`story: ok, ${Object.keys(files).length} files, ${total} lines, ${json.length} bytes of json`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
