import type { Plugin } from 'vite';

export function devDataPlugin(): Plugin;
export function collectAll(): Promise<unknown>;
export function collectBeads(): Promise<unknown>;
export function collectOpenSpec(): unknown;
export function collectInk(): unknown;
