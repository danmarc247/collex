/** Shown name of an enemy model, on its bar and on the death screen. Ids that are no name have their own. */
const LABELS: Readonly<Record<string, string>> = { standin: 'PROXY FRAME' };

export const enemyLabel = (id: string): string => LABELS[id] ?? id.replaceAll('_', ' ').toUpperCase();
