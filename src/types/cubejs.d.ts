declare module 'cubejs' {
  class Cube {
    constructor(other?: Cube);
    static initSolver(): void;
    static fromString(str: string): Cube;
    static random(): Cube;
    static inverse(alg: string): string;
    move(alg: string): this;
    asString(): string;
    isSolved(): boolean;
    solve(maxDepth?: number): string;
    clone(): Cube;
    identity(): this;
  }

  export = Cube;
}
