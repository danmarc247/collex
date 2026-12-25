import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const SRC_DIR = path.join(ROOT, 'src');

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (/\.(?:ts|tsx|js|mjs|cjs|html)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const FORBIDDEN_NETWORK_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: 'navigator.sendBeacon / sendBeacon', re: /\bsendBeacon\s*\(/ },
  { label: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { label: 'WebSocket', re: /\bnew\s+WebSocket\s*\(/ },
  { label: 'EventSource', re: /\bnew\s+EventSource\s*\(/ },
  { label: 'external fetch URL', re: /\bfetch\s*\(\s*['"`]https?:\/\// },
  {
    label: 'analytics/telemetry SDK import',
    re: /(?:from|import)\s+['"`](?:posthog|mixpanel|amplitude|@sentry|@datadog|@segment|plausible|umami|matomo|@vercel\/analytics|@google-analytics)/i,
  },
];

describe('Telemetry & outbound network guard', () => {
  test('src/ and index.html contain zero outbound telemetry, beacons, sockets, or external fetches', () => {
    const files = [...collectSourceFiles(SRC_DIR), path.join(ROOT, 'index.html')];
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(ROOT, file);
      for (const { label, re } of FORBIDDEN_NETWORK_PATTERNS) {
        if (re.test(content)) {
          violations.push(`${rel}: matched forbidden ${label}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  test('package.json contains no analytics or telemetry SDK dependencies', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const allDeps = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
    const banned =
      /^(?:posthog|mixpanel|amplitude|@sentry\/|@datadog\/|@segment\/|plausible|umami|matomo|@vercel\/analytics|analytics-node|google-analytics)/i;
    expect(allDeps.filter((d) => banned.test(d))).toEqual([]);
  });

  test('OpenSpec CLI invocations disable telemetry and update checks', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const verify = pkg.scripts?.verify ?? '';
    expect(verify).toContain('OPENSPEC_TELEMETRY=0');
    expect(verify).toContain('OPENSPEC_NO_UPDATE_CHECK=1');
    expect(verify).toContain('DO_NOT_TRACK=1');

    const impactPlan = fs.readFileSync(path.join(ROOT, 'scripts/impact-plan.ts'), 'utf8');
    expect(impactPlan).toContain("OPENSPEC_TELEMETRY: '0'");
    expect(impactPlan).toContain("OPENSPEC_NO_UPDATE_CHECK: '1'");
    expect(impactPlan).toContain("DO_NOT_TRACK: '1'");
  });
});
