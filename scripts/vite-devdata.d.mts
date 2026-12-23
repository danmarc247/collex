import type { Plugin } from 'vite';

export function devDataPlugin(collectSnapshot?: typeof collectAll): Plugin;
export function collectAll(): Promise<unknown>;
export function collectBeads(): Promise<unknown>;
export function collectOpenSpec(): unknown;
export function collectInk(): unknown;
