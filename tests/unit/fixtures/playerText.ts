/** Collects text the player can read from the source: string literals, without ids, tags and developer output. */
import { readdirSync, readFileSync } from 'node:fs';
import { parseAst } from 'rolldown/parseAst';

interface Node {
  type: string;
  [key: string]: unknown;
}
const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';

/** An id, path, class list or selector: no capital letter or space that a sentence would have. */
const ID = /^[a-z0-9_$][\w$./:#%-]*$|^[.#/@]|^\[[a-z-]+[\]=~|^$*]|^--|^data-/;
/** Attributes and keys whose value names something for the program. */
const ID_KEYS =
  /^(id|class|className|cls|key|testid|data-.*|kind|type|role|base|effect|archetypeId|url|name\$)$/;

/** Calls whose text reaches developers only. */
const DEVELOPER_CALL =
  /^(Error|TypeError|RangeError|console|debug|markUsed|import|querySelector\w*|closest|matches)$/;

const calleeName = (node: Node): string => {
  const callee = node.callee as Node | undefined;
  if (!callee) return '';
  if (callee.type === 'MemberExpression') {
    const object = callee.object as Node;
    if (object.type === 'Identifier' && object.name === 'console') return 'console';
    return String((callee.property as Node).name ?? '');
  }
  return String(callee.name ?? '');
};
const keyName = (node: Node): string => {
  const key = node.key as Node | undefined;
  return String(key?.name ?? key?.value ?? '');
};

function collect(node: unknown, found: string[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, found);
    return;
  }
  if (!isNode(node)) return;
  if (/^(Import|ExportAll|TS(?!As|Satisfies|NonNull))/.test(node.type)) return;
  if (node.type === 'BinaryExpression' && /^[!=]=/.test(String(node.operator))) return;
  if (node.type === 'SwitchCase') {
    collect(node.consequent, found);
    return;
  }
  if (/^(Call|New)Expression$/.test(node.type) && DEVELOPER_CALL.test(calleeName(node))) return;
  if (node.type === 'Property') {
    if (!ID_KEYS.test(keyName(node))) collect(node.value, found);
    return;
  }
  if (node.type === 'Literal' && typeof node.value === 'string') found.push(node.value);
  if (node.type === 'TemplateLiteral') {
    // A gap stands for the inserted value, so words on both sides stay apart.
    found.push((node.quasis as Node[]).map((q) => (q.value as { cooked: string }).cooked).join(' … '));
    collect(node.expressions, found);
    return;
  }
  for (const [name, child] of Object.entries(node)) if (name !== 'type') collect(child, found);
}

export function textsIn(source: string): string[] {
  const found: string[] = [];
  collect(parseAst(source, { lang: 'ts' }).body, found);
  return found.map((text) => text.trim()).filter((text) => /[a-z]{2}/i.test(text) && !ID.test(text));
}

/** Every TypeScript file below a folder of `src`. */
export function sourceFiles(folder: string): string[] {
  return readdirSync(`src/${folder}`, { recursive: true, encoding: 'utf8' })
    .map((name) => `src/${folder}/${name.replaceAll('\\', '/')}`)
    .filter((name) => name.endsWith('.ts'));
}
export const readTexts = (file: string): string[] => textsIn(readFileSync(file, 'utf8'));
