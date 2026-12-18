export const ROOT: string;
export const STORY_DIR: string;
export const OUT_FILE: string;
export const ROOT_FILE: string;
export function readSources(dir?: string): Record<string, string>;
export function compileStory(files?: Record<string, string>): {
  json: string;
  errors: string[];
  warnings: string[];
};
export function classify(raw: string): 'skip' | 'content' | 'choice';
export function lineIds(text: string): string[];
export function lintSources(files?: Record<string, string>): string[];
export function assignIds(files?: Record<string, string>): Record<string, string>;
