/** Set COLLEX_E2E_PORT for the entire verify run to isolate it from other builds and previews. */
const port = Number(process.env.COLLEX_E2E_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('COLLEX_E2E_PORT must be an integer between 1 and 65535');
}

export const e2ePort = port;
export const e2eDir = process.env.COLLEX_E2E_PORT ? `node_modules/.cache/collex-e2e/${port}` : undefined;
