declare module 'tracery-grammar' {
  export interface Grammar {
    addModifiers(modifiers: Record<string, (s: string, params?: string[]) => string>): void;
    flatten(rule: string): string;
  }
  export const baseEngModifiers: Record<string, (s: string, params?: string[]) => string>;
  export function createGrammar(raw: Record<string, string | string[]>): Grammar;
  export function setRng(fn: () => number): void;
  const tracery: {
    createGrammar: typeof createGrammar;
    baseEngModifiers: typeof baseEngModifiers;
    setRng: typeof setRng;
  };
  export default tracery;
}
