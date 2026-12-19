declare module 'labyrinthos' {
  export interface LabyrinthosTileMap {
    width: number;
    height: number;
    data: number[];
    seed(value: number): void;
    fill(value: number): void;
  }
  export interface LabyrinthosApi {
    TileMap: new (opts: { width: number; height: number }) => LabyrinthosTileMap;
    mazes: {
      CellularAutomata(map: LabyrinthosTileMap, opts?: Record<string, unknown>): void;
      RecursiveBacktrack(map: LabyrinthosTileMap, opts?: Record<string, unknown>): void;
      EllersAlgorithm(map: LabyrinthosTileMap, opts?: Record<string, unknown>): void;
      AldousBroder(map: LabyrinthosTileMap, opts?: Record<string, unknown>): void;
      Metroidvania(map: LabyrinthosTileMap, opts?: Record<string, unknown>): void;
    };
  }
  const labyrinthos: LabyrinthosApi;
  export default labyrinthos;
}
