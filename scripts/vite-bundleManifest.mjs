/** Writes JS chunk metadata from production builds to a cache manifest for bundle budget tests. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

export const BUNDLE_MANIFEST_PATH = 'node_modules/.cache/collex-build/chunks.json';

/**
 * @param {string} [outFile]
 * @returns {import('vite').Plugin}
 */
export function bundleManifestPlugin(outFile = BUNDLE_MANIFEST_PATH) {
  let root = process.cwd();
  let isProduction = false;
  let shouldWrite = false;
  return {
    name: 'collex-bundle-manifest',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      isProduction = config.isProduction;
      shouldWrite = config.build.write !== false;
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle, isWrite) {
        if (!isProduction || !shouldWrite || !isWrite) return;
        const chunks = [];
        for (const item of Object.values(bundle)) {
          if (item.type !== 'chunk') continue;
          chunks.push({
            fileName: item.fileName,
            isEntry: item.isEntry,
            imports: item.imports,
            dynamicImports: item.dynamicImports,
            moduleIds: item.moduleIds,
            gzipBytes: gzipSync(item.code).byteLength,
          });
        }
        chunks.sort((a, b) => (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0));
        const target = resolve(root, outFile);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, `${JSON.stringify({ chunks }, null, 2)}\n`);
      },
    },
  };
}
