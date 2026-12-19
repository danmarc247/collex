declare module '@yantra-core/sutra' {
  export interface SutraNode {
    if(condition: string): SutraNode;
    then(action: string): SutraNode;
    else(action: string): SutraNode;
  }
  export class Sutra {
    addCondition(name: string, fn: (data: Record<string, unknown>, gameState?: unknown) => boolean): this;
    addAction(node: { if: string; then: Array<{ action: string }> }): void;
    if(condition: string): SutraNode;
    on(event: string, fn: (data: Record<string, unknown>, node?: unknown, gameState?: unknown) => void): this;
    tick(data: Record<string, unknown>, gameState?: unknown): void;
  }
  export function createSutra(): Sutra;
}
