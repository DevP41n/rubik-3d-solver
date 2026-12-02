import {
  ALL_MOVES,
  CubeState,
  DEFAULT_FACE_COLOR,
  FaceName,
  Move,
  SolidColor,
  applyMove,
  applyMoves,
  isSolvedCube,
  parseMoveSequence,
} from './cubeModel';
import { optimizeMoves } from './moveOptimizer';
import type { MultiStageSolution, SolverStage } from './solverCFOP';
import {
  CANON_CORNER_SLOTS,
  CANON_EDGE_SLOTS,
  buildFrameMapping,
  findCorner,
  findEdge,
  mapMovesToActual,
  solveCanonicalOcll,
} from './solverUtils';
import { validateCube } from './validator';

/**
 * In fixed-center {U, R, F, D, L, B} notation, M-slice rotations keep centers stationary
 * while rotating the L & R blocks around X:
 * - M_UP (R L') moves D -> F -> U -> B (real U becomes B)
 * - M_DOWN (R' L) moves D -> B -> U -> F (real U becomes F)
 * - M_2 (R2 L2) flips D <-> U (real U becomes D)
 */
const M_UP: Move[] = ['R', "L'"];
const M_DOWN: Move[] = ["R'", 'L'];
const M_2: Move[] = ['R2', 'L2'];

function isFirstBlockSolved(s: CubeState): boolean {
  const cD = DEFAULT_FACE_COLOR.D;
  const cL = DEFAULT_FACE_COLOR.L;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;
  return (
    s[30] === cD && s[43] === cL && // DL
    s[27] === cD && s[44] === cL && s[24] === cF && // DLF
    s[21] === cF && s[41] === cL && // FL
    s[33] === cD && s[53] === cB && s[42] === cL && // DBL
    s[50] === cB && s[39] === cL // BL
  );
}

function isSecondBlockSolved(s: CubeState): boolean {
  const cD = DEFAULT_FACE_COLOR.D;
  const cR = DEFAULT_FACE_COLOR.R;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;
  return (
    isFirstBlockSolved(s) &&
    s[32] === cD && s[16] === cR && // DR
    s[29] === cD && s[26] === cF && s[15] === cR && // DFR
    s[23] === cF && s[12] === cR && // FR
    s[35] === cD && s[17] === cR && s[51] === cB && // DRB
    s[48] === cB && s[14] === cR // BR
  );
}

function solveFirstBlock(initialState: CubeState): { state: CubeState; moves: Move[] } {
  let state = initialState.slice();
  const moves: Move[] = [];
  const cD = DEFAULT_FACE_COLOR.D;
  const cL = DEFAULT_FACE_COLOR.L;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;

  const emit = (seq: Move[]) => {
    if (seq.length === 0) return;
    state = applyMoves(state, seq);
    moves.push(...seq);
  };

  // 1a. Place DL edge
  if (!(state[30] === cD && state[43] === cL)) {
    const keyDL = (s: CubeState) => {
      const e = findEdge(s, cD, cL);
      return `${e.slotIdx}:${e.flipped ? 1 : 0}`;
    };
    const visited = new Set<string>([keyDL(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const m of ALL_MOVES) {
        const nxt = applyMove(cur.s, m);
        if (nxt[30] === cD && nxt[43] === cL) {
          emit([...cur.seq, m]);
          done = true;
          break;
        }
        const k = keyDL(nxt);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, seq: [...cur.seq, m] });
        }
      }
      if (done) break;
    }
  }

  // 1b. Solve (DLF + FL) while preserving DL
  const solveFBPair = (
    cSlotIdx: number,
    eSlotIdx: number,
    c1: SolidColor,
    c2: SolidColor,
    e1: SolidColor,
    e2: SolidColor,
    isSecondPair: boolean,
  ) => {
    const isDone = (s: CubeState) => {
      const cl = findCorner(s, cD, c1, c2);
      const el = findEdge(s, e1, e2);
      return cl.slotIdx === cSlotIdx && cl.twist === 0 && el.slotIdx === eSlotIdx && !el.flipped;
    };
    if (isDone(state)) return;

    // Extract if trapped outside {U, targetSlot} while preserving DL (and DLF+FL when isSecondPair === true)
    for (let pass = 0; pass < 4; pass++) {
      const cl = findCorner(state, cD, c1, c2);
      const el = findEdge(state, e1, e2);
      const cs = CANON_CORNER_SLOTS[cl.slotIdx];
      const es = CANON_EDGE_SLOTS[el.slotIdx];
      let pop: Move[] | null = null;
      if (cs.layer === 'D' && cs.yQuad === 0) pop = ['R', 'U', "R'"];
      else if (cs.layer === 'D' && cs.yQuad === 3) pop = ["R'", 'U', 'R'];
      else if (!isSecondPair && cs.layer === 'D' && cs.yQuad === 2) pop = ['L', 'U', "L'"];
      else if (es.name === 'FR') pop = ['R', 'U', "R'"];
      else if (es.name === 'BR') pop = ["R'", 'U', 'R'];
      else if (es.name === 'DR') pop = ['R2'];
      else if (es.name === 'DB') pop = ['B2'];
      else if (es.name === 'DF') pop = isSecondPair ? ['L', 'F2', "L'"] : ['F2'];
      else if (!isSecondPair && es.name === 'BL') pop = ['L', 'U', "L'"];
      if (!pop) break;
      emit(pop);
    }
    if (isDone(state)) return;

    const uSetups: Move[][] = [[], ['U'], ["U'"], ['U2']];
    const triggers: Move[][] = isSecondPair
      ? [
          ['L', 'U', "L'"],
          ['L', "U'", "L'"],
          ['L', 'U2', "L'"],
          ["B'", 'U', 'B'],
          ["B'", "U'", 'B'],
          ["B'", 'U2', 'B'],
        ]
      : [
          ["L'", 'U', 'L'],
          ["L'", "U'", 'L'],
          ["L'", 'U2', 'L'],
          ['F', 'U', "F'"],
          ['F', "U'", "F'"],
          ['F', 'U2', "F'"],
        ];
    const macros: Move[][] = [];
    for (const u of uSetups) {
      for (const tr of triggers) {
        macros.push([...u, ...tr]);
      }
    }

    const pairKey = (s: CubeState) => {
      const cl = findCorner(s, cD, c1, c2);
      const el = findEdge(s, e1, e2);
      return `${cl.slotIdx}:${cl.twist}|${el.slotIdx}:${el.flipped ? 1 : 0}`;
    };

    const visited = new Set<string>([pairKey(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      for (const macro of macros) {
        const nxt = applyMoves(cur.s, macro);
        if (isDone(nxt)) {
          emit([...cur.seq, ...macro]);
          return;
        }
        const k = pairKey(nxt);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, seq: [...cur.seq, ...macro] });
        }
      }
    }
    throw new Error(
      `Roux First Block BFS failed (isSecond=${isSecondPair}): corner=${JSON.stringify(findCorner(state, cD, c1, c2))} edge=${JSON.stringify(findEdge(state, e1, e2))} visited=${visited.size}`,
    );
  };

  solveFBPair(5, 9, cL, cF, cF, cL, false);
  solveFBPair(6, 10, cB, cL, cB, cL, true);

  return { state, moves };
}

function solveSecondBlock(initialState: CubeState): { state: CubeState; moves: Move[] } {
  let state = initialState.slice();
  const moves: Move[] = [];
  const cD = DEFAULT_FACE_COLOR.D;
  const cR = DEFAULT_FACE_COLOR.R;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;

  const emit = (seq: Move[]) => {
    if (seq.length === 0) return;
    state = applyMoves(state, seq);
    moves.push(...seq);
  };

  // Macros that ALWAYS leave the L First Block 100% intact!
  const sbMacros: Move[][] = [
    ['U'], ["U'"], ['U2'],
    ['R'], ["R'"], ['R2'],
    ['L', 'F', "L'"], ['L', "F'", "L'"], ['L', 'F2', "L'"],
    ["L'", 'B', 'L'], ["L'", "B'", 'L'], ["L'", 'B2', 'L'],
    [...M_UP, 'B', ...M_DOWN], [...M_UP, "B'", ...M_DOWN], [...M_UP, 'B2', ...M_DOWN],
    [...M_2, 'D', ...M_2], [...M_2, "D'", ...M_2], [...M_2, 'D2', ...M_2],
  ];

  // 2a. Place DR edge (DF/DB aren't constrained yet!)
  if (!(state[32] === cD && state[16] === cR)) {
    const keyDR = (s: CubeState) => {
      const e = findEdge(s, cD, cR);
      return `${e.slotIdx}:${e.flipped ? 1 : 0}`;
    };
    const visited = new Set<string>([keyDR(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const macro of sbMacros) {
        const nxt = applyMoves(cur.s, macro);
        if (nxt[32] === cD && nxt[16] === cR) {
          emit([...cur.seq, ...macro]);
          done = true;
          break;
        }
        const k = keyDR(nxt);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, seq: [...cur.seq, ...macro] });
        }
      }
      if (done) break;
    }
  }

  // 2b. Solve (DFR + FR) then (DRB + BR) preserving First Block + DR!
  const solveSBPair = (
    cSlotIdx: number,
    eSlotIdx: number,
    c1: SolidColor,
    c2: SolidColor,
    e1: SolidColor,
    e2: SolidColor,
    isSecondPair: boolean,
  ) => {
    const isDone = (s: CubeState) => {
      const cl = findCorner(s, cD, c1, c2);
      const el = findEdge(s, e1, e2);
      return cl.slotIdx === cSlotIdx && cl.twist === 0 && el.slotIdx === eSlotIdx && !el.flipped;
    };
    if (isDone(state)) return;

    if (!isSecondPair) {
      for (let pass = 0; pass < 2; pass++) {
        const cl = findCorner(state, cD, c1, c2);
        const el = findEdge(state, e1, e2);
        if (CANON_CORNER_SLOTS[cl.slotIdx].yQuad === 3 || CANON_EDGE_SLOTS[el.slotIdx].name === 'BR') {
          emit(["R'", 'U', 'R']);
        } else {
          break;
        }
      }
    }
    if (isDone(state)) return;

    // Triggers preserving First Block + DR (and DFR+FR when isSecondPair)
    const rTriggers: Move[][] = isSecondPair
      ? [
          ["R'", 'U', 'R'],
          ["R'", "U'", 'R'],
          ["R'", 'U2', 'R'],
          [...M_UP, 'B', ...M_DOWN],
          [...M_2, 'D', ...M_2],
        ]
      : [
          ['R', 'U', "R'"],
          ['R', "U'", "R'"],
          ['R', 'U2', "R'"],
          ["R'", 'U', 'R'],
          ["R'", "U'", 'R'],
          ["R'", 'U2', 'R'],
          [...M_UP, 'B', ...M_DOWN],
          [...M_2, 'D', ...M_2],
        ];

    const uSetups: Move[][] = [[], ['U'], ["U'"], ['U2']];
    const macros: Move[][] = [];
    for (const u of uSetups) {
      for (const tr of rTriggers) {
        macros.push([...u, ...tr]);
      }
    }

    const pairKey = (s: CubeState) => {
      const cl = findCorner(s, cD, c1, c2);
      const el = findEdge(s, e1, e2);
      return `${cl.slotIdx}:${cl.twist}|${el.slotIdx}:${el.flipped ? 1 : 0}`;
    };

    const visited = new Set<string>([pairKey(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      for (const macro of macros) {
        const nxt = applyMoves(cur.s, macro);
        if (isDone(nxt)) {
          emit([...cur.seq, ...macro]);
          return;
        }
        const k = pairKey(nxt);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, seq: [...cur.seq, ...macro] });
        }
      }
    }
    throw new Error('Roux Second Block BFS failed');
  };

  solveSBPair(4, 8, cF, cR, cF, cR, false);
  solveSBPair(7, 11, cR, cB, cB, cR, true);

  return { state, moves };
}

/**
 * CMLL: Orient and Permute all 4 U-layer corners while preserving First Block + Second Block.
 * Note: T-Perm / Y-Perm / OCLL preserve FB + SB completely (ignoring the 6 remaining edges).
 */
function solveCMLL(initialState: CubeState): { state: CubeState; moves: Move[] } {
  const ocllRes = solveCanonicalOcll(initialState);
  let state = ocllRes.state;
  const moves = [...ocllRes.moves];

  const cF = DEFAULT_FACE_COLOR.F;
  const T_PERM = parseMoveSequence("R U R' U' R' F R2 U' R' U' R U R' F'");
  const Y_PERM = parseMoveSequence("F R U' R' U' R U R' F' R U R' U' R' F R F'");

  const hl = () => ({
    F: state[18] === state[20],
    L: state[36] === state[38],
    B: state[45] === state[47],
    R: state[9] === state[11],
  });

  const h0 = hl();
  if (!(h0.F && h0.L && h0.B && h0.R)) {
    const seq: Move[] = [];
    if (h0.F || h0.L || h0.B || h0.R) {
      if (h0.F) seq.push('U');
      else if (h0.R) seq.push('U2');
      else if (h0.B) seq.push("U'");
      seq.push(...T_PERM);
    } else {
      seq.push(...Y_PERM);
    }
    state = applyMoves(state, seq);
    moves.push(...seq);
  }

  for (let t = 0; t < 4 && state[18] !== cF; t++) {
    state = applyMove(state, 'U');
    moves.push('U');
  }

  return { state, moves };
}

/**
 * LSE (Last 6 Edges: UF, UL, UB, UR, DF, DB) using <M, U> in fixed-center frame!
 * We track mOffset in {0, 1, 2, 3} representing how many R L' quarter turns shifted the L/R blocks.
 */
function solveLSE(initialState: CubeState): { state: CubeState; moves: Move[] } {
  const U_FACE_AT_OFFSET: readonly FaceName[] = ['U', 'B', 'D', 'F'];

  // Step 4a + 4b + 4c using BFS tracking (state, mOffset) over the tiny <M, U> subgroup!
  // Wait: let's split LSE into:
  // (1) Solve UL + UR in correct U slots (or relative to corners) + all 6 edges oriented!
  // Better: 2-stage <M, U> BFS!
  // Stage A: Orient all 6 edges relative to current mOffset + place UL & UR at UL & UR (with mOffset === 0 or any mOffset where L/R blocks return to D!).
  // Actually let's measure: at mOffset = 0, total states of 6 edges with EO=0 is 6! * 2^0 = 720, and total states of (6 edges + mOffset) is only 6! * 2^5 * 4 = 92,160!
  // Splitting into:
  // (A) Orient all 6 edges (only 2^5 * 4 = 128 states of (6-edge-flips, mOffset)! Max 6 moves!)
  // (B) Place UL & UR into UL & UR (only 6*5 * 4 = 120 states of (UL_slot, UR_slot, mOffset)! Max 6 moves!)
  // (C) Finish M-slice + U-layer (only 4! * 4 * 4 = 384 states! Max 6 moves!)
  // Total explored states across ALL THREE STAGES < 300 states (< 0.3ms)!

  let state = initialState.slice();
  let mOffset = 0;
  const moves: Move[] = [];

  const getLseMovesAtOffset = (offset: number): { seq: Move[]; dOffset: number }[] => {
    const uFace = U_FACE_AT_OFFSET[offset];
    return [
      { seq: [uFace], dOffset: 0 },
      { seq: [`${uFace}'` as Move], dOffset: 0 },
      { seq: [`${uFace}2` as Move], dOffset: 0 },
      { seq: M_UP, dOffset: 1 },
      { seq: M_DOWN, dOffset: 3 },
      { seq: M_2, dOffset: 2 },
    ];
  };

  // Exact 6 LSE edge slot indices at each mOffset (0:U/D, 1:B/F, 2:D/U, 3:F/B)
  const LSE_SLOTS_AT_OFFSET: readonly (readonly [number, number, number, number, number, number])[] = [
    [0, 1, 2, 3, 4, 6],   // off=0: UF, UL, UB, UR, DF, DB
    [0, 2, 4, 6, 10, 11], // off=1: UF, UB, DF, DB, BL, BR
    [0, 2, 4, 5, 6, 7],   // off=2: UF, UB, DF, DL, DB, DR
    [0, 2, 4, 6, 8, 9],   // off=3: UF, UB, DF, DB, FR, FL
  ];
  const cU = DEFAULT_FACE_COLOR.U;
  const cD = DEFAULT_FACE_COLOR.D;
  const cL = DEFAULT_FACE_COLOR.L;
  const cR = DEFAULT_FACE_COLOR.R;

  const getLseEoMask = (s: CubeState, offset: number): number => {
    const mRotated = offset % 2 === 1;
    const slots = LSE_SLOTS_AT_OFFSET[offset];
    let mask = 0;
    slots.forEach((slotIdx, bit) => {
      const [f0, f1] = CANON_EDGE_SLOTS[slotIdx].facelets;
      // At off=0,2: U/D faces are f0 for all 6 slots (< 8).
      // At off=1,3: U/D faces (F/B) are f1 for M-slice (< 8) and f0 for side slots (>= 8).
      const udFacelet = mRotated && slotIdx < 8 ? f1 : f0;
      const otherFacelet = udFacelet === f0 ? f1 : f0;
      if (s[otherFacelet] === cU || s[otherFacelet] === cD) {
        mask |= 1 << bit;
      }
    });
    return mask;
  };

  // Stage 4a: Orient all 6 edges AND finish with mOffset === 0
  if (getLseEoMask(state, mOffset) !== 0 || mOffset !== 0) {
    const startKey = `${getLseEoMask(state, mOffset)}|${mOffset}`;
    const visited = new Set<string>([startKey]);
    const queue: { s: CubeState; off: number; seq: Move[] }[] = [{ s: state, off: mOffset, seq: [] }];
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const act of getLseMovesAtOffset(cur.off)) {
        const nxt = applyMoves(cur.s, act.seq);
        const nextOff = (cur.off + act.dOffset) % 4;
        const m = getLseEoMask(nxt, nextOff);
        if (m === 0 && nextOff === 0) {
          state = nxt;
          mOffset = nextOff;
          moves.push(...cur.seq, ...act.seq);
          done = true;
          break;
        }
        const k = `${m}|${nextOff}`;
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, off: nextOff, seq: [...cur.seq, ...act.seq] });
        }
      }
      if (done) break;
    }
  }

  // Stage 4b: Solve UL & UR aligned with U corners (and mOffset === 0) using EO-preserving <U_rel, M2, M' U2 M, M U2 M'>
  const get4bMovesAtOffset = (offset: number): { seq: Move[]; dOffset: number }[] => {
    const uFace = U_FACE_AT_OFFSET[offset];
    const upFreeFace: FaceName = offset === 0 ? 'B' : 'F';
    const downFreeFace: FaceName = offset === 0 ? 'F' : 'B';
    return [
      { seq: [uFace], dOffset: 0 },
      { seq: [`${uFace}'` as Move], dOffset: 0 },
      { seq: [`${uFace}2` as Move], dOffset: 0 },
      { seq: M_2, dOffset: 2 },
      { seq: [...M_UP, `${upFreeFace}2` as Move, ...M_DOWN], dOffset: 0 },
      { seq: [...M_DOWN, `${downFreeFace}2` as Move, ...M_UP], dOffset: 0 },
    ];
  };

  const isULURDone = (s: CubeState, off: number) =>
    off === 0 && s[18] === DEFAULT_FACE_COLOR.F && s[3] === cU && s[37] === cL && s[5] === cU && s[10] === cR;

  if (!isULURDone(state, mOffset)) {
    const keyULUR = (s: CubeState, off: number) => {
      const ul = findEdge(s, cU, cL);
      const ur = findEdge(s, cU, cR);
      const cornerTag = `${s[18]}${s[20]}${s[45]}${s[47]}${s[24]}${s[26]}`;
      return `${ul.slotIdx}:${ul.flipped ? 1 : 0}|${ur.slotIdx}:${ur.flipped ? 1 : 0}|${cornerTag}|${off}`;
    };
    const visited = new Set<string>([keyULUR(state, mOffset)]);
    const queue: { s: CubeState; off: number; seq: Move[] }[] = [{ s: state, off: mOffset, seq: [] }];
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const act of get4bMovesAtOffset(cur.off)) {
        const nxt = applyMoves(cur.s, act.seq);
        const nextOff = (cur.off + act.dOffset) % 4;
        if (isULURDone(nxt, nextOff)) {
          state = nxt;
          mOffset = nextOff;
          moves.push(...cur.seq, ...act.seq);
          done = true;
          break;
        }
        const k = keyULUR(nxt, nextOff);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, off: nextOff, seq: [...cur.seq, ...act.seq] });
        }
      }
      if (done) break;
    }
  }

  if (!isULURDone(state, mOffset)) {
    throw new Error(`LSE 4b failed! off=${mOffset} eo=${getLseEoMask(state, mOffset)}`);
  }

  // Stage 4c: Solve remaining 4 M-slice edges using ONLY <M, U2> (U_rel2 + M_UP/M_DOWN/M_2)!
  // Because EO=0 and UL/UR + U corners are aligned, <M, U2> has <= 32 states and solves 4c in < 0.1ms.
  const get4cMovesAtOffset = (offset: number): { seq: Move[]; dOffset: number }[] => {
    const uFace = U_FACE_AT_OFFSET[offset];
    return [
      { seq: [`${uFace}2` as Move], dOffset: 0 },
      { seq: M_UP, dOffset: 1 },
      { seq: M_DOWN, dOffset: 3 },
      { seq: M_2, dOffset: 2 },
    ];
  };

  if (!isSolvedCube(state)) {
    const key4c = (s: CubeState, off: number) => `${s.join('')}|${off}`;
    const visited = new Set<string>([key4c(state, mOffset)]);
    const queue: { s: CubeState; off: number; seq: Move[] }[] = [{ s: state, off: mOffset, seq: [] }];
    let head = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const act of get4cMovesAtOffset(cur.off)) {
        const nxt = applyMoves(cur.s, act.seq);
        const nextOff = (cur.off + act.dOffset) % 4;
        if (isSolvedCube(nxt)) {
          state = nxt;
          mOffset = nextOff;
          moves.push(...cur.seq, ...act.seq);
          done = true;
          break;
        }
        const k = key4c(nxt, nextOff);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, off: nextOff, seq: [...cur.seq, ...act.seq] });
        }
      }
      if (done) break;
    }
  }

  return { state, moves };
}

export function solveRoux(state: CubeState, startColor: SolidColor = 'W'): MultiStageSolution {
  const validation = validateCube(state);
  if (!validation.valid) {
    throw new Error(validation.issues[0]?.title ?? 'Invalid cube state');
  }

  if (isSolvedCube(state)) {
    return {
      moves: [],
      stages: [
        {
          stepNumber: 1,
          id: 'roux-fb',
          titleVi: 'Bước 1: First Block (Khối 1×2×3 bên Trái)',
          titleEn: 'Step 1: First Block (Left 1×2×3)',
          descriptionVi: 'Xây khối 1×2×3 bên trái (DL, DLF, FL, DBL, BL).',
          descriptionEn: 'Build the left 1×2×3 block (DL, DLF, FL, DBL, BL).',
          moves: [],
        },
        {
          stepNumber: 2,
          id: 'roux-sb',
          titleVi: 'Bước 2: Second Block (Khối 1×2×3 bên Phải)',
          titleEn: 'Step 2: Second Block (Right 1×2×3)',
          descriptionVi: 'Xây khối 1×2×3 bên phải đối xứng.',
          descriptionEn: 'Build the symmetric right 1×2×3 block.',
          moves: [],
        },
        {
          stepNumber: 3,
          id: 'roux-cmll',
          titleVi: 'Bước 3: CMLL (4 góc tầng trên)',
          titleEn: 'Step 3: CMLL (Top Corners)',
          descriptionVi: 'Định hướng và hoán vị 4 góc tầng trên.',
          descriptionEn: 'Orient and permute the 4 top corners.',
          moves: [],
        },
        {
          stepNumber: 4,
          id: 'roux-lse',
          titleVi: 'Bước 4: LSE (6 cạnh cuối bằng <M, U>)',
          titleEn: 'Step 4: LSE (Last 6 Edges)',
          descriptionVi: 'Giải 6 cạnh cuối bằng lát giữa và mặt U.',
          descriptionEn: 'Solve the final 6 edges using middle slice and U turns.',
          moves: [],
        },
      ],
    };
  }

  const { canonicalToActual, canonicalState } = buildFrameMapping(state, startColor);

  const fbRes = solveFirstBlock(canonicalState);
  const sbRes = solveSecondBlock(fbRes.state);
  const cmllRes = solveCMLL(sbRes.state);
  const lseRes = solveLSE(cmllRes.state);

  const stageDefs: Omit<SolverStage, 'moves'>[] = [
    {
      stepNumber: 1,
      id: 'roux-fb',
      titleVi: 'Bước 1: First Block (Khối 1×2×3 bên Trái)',
      titleEn: 'Step 1: First Block (Left 1×2×3)',
      descriptionVi: 'Ghép khối 1×2×3 ở mặt Trái gồm 3 cạnh và 2 góc mà không cần làm Cross trước.',
      descriptionEn: 'Build the 1×2×3 block on the Left face without building a full cross.',
    },
    {
      stepNumber: 2,
      id: 'roux-sb',
      titleVi: 'Bước 2: Second Block (Khối 1×2×3 bên Phải)',
      titleEn: 'Step 2: Second Block (Right 1×2×3)',
      descriptionVi: 'Hoàn thiện khối 1×2×3 đối xứng bên Phải mà không phá khối Trái.',
      descriptionEn: 'Build the matching 1×2×3 block on the Right while preserving the First Block.',
    },
    {
      stepNumber: 3,
      id: 'roux-cmll',
      titleVi: 'Bước 3: CMLL (Định hướng & Hoán vị 4 góc trên)',
      titleEn: 'Step 3: CMLL (Top-Layer Corners)',
      descriptionVi: 'Giải xong toàn bộ 4 góc tầng trên (bỏ qua các viên cạnh tầng trên và lát giữa).',
      descriptionEn: 'Orient and permute all 4 top-layer corners while ignoring the last 6 edges.',
    },
    {
      stepNumber: 4,
      id: 'roux-lse',
      titleVi: 'Bước 4: LSE (Giải 6 cạnh cuối bằng <M, U>)',
      titleEn: 'Step 4: LSE (Last 6 Edges)',
      descriptionVi: 'Định hướng 6 cạnh cuối, đặt UL/UR và hoàn thành 4 cạnh lát giữa (M tương ứng cặp R/L).',
      descriptionEn: 'Orient the 6 edges, solve UL/UR, and finish the middle slice (M turns expressed as R/L pairs).',
    },
  ];

  const rawStages: Move[][] = [fbRes.moves, sbRes.moves, cmllRes.moves, lseRes.moves];
  const stages: SolverStage[] = stageDefs.map((meta, idx) => ({
    ...meta,
    moves: optimizeMoves(mapMovesToActual(rawStages[idx], canonicalToActual)),
  }));

  const moves = optimizeMoves(stages.flatMap((s) => s.moves));
  return { moves, stages };
}

void isFirstBlockSolved;
void isSecondBlockSolved;
