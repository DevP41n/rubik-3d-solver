import {
  ALL_MOVES,
  CubeState,
  DEFAULT_FACE_COLOR,
  Move,
  SolidColor,
  applyMove,
  applyMoves,
  isSolvedCube,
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
  solveCanonicalPll,
} from './solverUtils';
import { validateCube } from './validator';

const EO_PRESERVING_MOVES: readonly Move[] = [
  'U', "U'", 'U2',
  'D', "D'", 'D2',
  'R', "R'", 'R2',
  'L', "L'", 'L2',
  'F2', 'B2',
];

const RUL_MOVES: readonly Move[] = ['U', "U'", 'U2', 'R', "R'", 'R2', 'L', "L'", 'L2'];
const RU_MOVES: readonly Move[] = ['U', "U'", 'U2', 'R', "R'", 'R2'];

/**
 * Compute 12-bit edge orientation mask in canonical frame (bit i = 1 iff edge at slot i is flipped
 * relative to Kociemba's F/B-primary middle + U/D-primary top/bottom orientation).
 */
export function getEdgeOrientationMask(state: CubeState): number {
  const cU = DEFAULT_FACE_COLOR.U;
  const cD = DEFAULT_FACE_COLOR.D;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;

  let mask = 0;
  for (let i = 0; i < 12; i++) {
    const [f0, f1] = CANON_EDGE_SLOTS[i].facelets;
    const a = state[f0];
    const b = state[f1];
    // An edge is "bad" (flipped = 1) when:
    // - It contains U/D and the U/D color sits on secondary (f1), OR
    // - It is a middle-layer edge (neither U nor D) and the F/B color sits on secondary (f1).
    let bad = false;
    if (b === cU || b === cD) {
      bad = true;
    } else if (a !== cU && a !== cD && (b === cF || b === cB)) {
      bad = true;
    }
    if (bad) mask |= 1 << i;
  }
  return mask;
}

function solveEOLine(initialState: CubeState): { state: CubeState; moves: Move[] } {
  let state = initialState.slice();
  const moves: Move[] = [];

  // 1. Solve EO (all 12 edges oriented -> mask === 0)
  const startMask = getEdgeOrientationMask(state);
  if (startMask !== 0) {
    const visited = new Set<number>([startMask]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;
    let found: { s: CubeState; seq: Move[] } | null = null;

    while (head < queue.length) {
      const cur = queue[head++];
      for (const m of ALL_MOVES) {
        const nxt = applyMove(cur.s, m);
        const mask = getEdgeOrientationMask(nxt);
        if (mask === 0) {
          found = { s: nxt, seq: [...cur.seq, m] };
          break;
        }
        if (!visited.has(mask)) {
          visited.add(mask);
          queue.push({ s: nxt, seq: [...cur.seq, m] });
        }
      }
      if (found) break;
    }

    if (!found) throw new Error('ZZ EO BFS failed');
    state = found.s;
    moves.push(...found.seq);
  }

  // 2. Place DF & DB line edges using EO-preserving moves (<U, D, R, L, F2, B2>)
  const cD = DEFAULT_FACE_COLOR.D;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;
  const isLineSolved = (s: CubeState) => s[28] === cD && s[25] === cF && s[34] === cD && s[52] === cB;

  if (!isLineSolved(state)) {
    const lineKey = (s: CubeState) => {
      const df = findEdge(s, cD, cF);
      const db = findEdge(s, cD, cB);
      return `${df.slotIdx}:${db.slotIdx}`;
    };

    const visited = new Set<string>([lineKey(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;
    let found: { s: CubeState; seq: Move[] } | null = null;

    while (head < queue.length) {
      const cur = queue[head++];
      for (const m of EO_PRESERVING_MOVES) {
        const nxt = applyMove(cur.s, m);
        if (isLineSolved(nxt)) {
          found = { s: nxt, seq: [...cur.seq, m] };
          break;
        }
        const k = lineKey(nxt);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, seq: [...cur.seq, m] });
        }
      }
      if (found) break;
    }

    if (!found) throw new Error('ZZ Line BFS failed');
    state = found.s;
    moves.push(...found.seq);
  }

  return { state, moves };
}

function solveZZF2L(initialState: CubeState): { state: CubeState; moves: Move[] } {
  let state = initialState.slice();
  const moves: Move[] = [];
  const cD = DEFAULT_FACE_COLOR.D;
  const cL = DEFAULT_FACE_COLOR.L;
  const cF = DEFAULT_FACE_COLOR.F;
  const cB = DEFAULT_FACE_COLOR.B;
  const cR = DEFAULT_FACE_COLOR.R;

  const emit = (seq: Move[]) => {
    if (seq.length === 0) return;
    state = applyMoves(state, seq);
    moves.push(...seq);
  };

  // 1. Place DL edge using <L, U, R>
  if (!(state[30] === cD && state[43] === cL)) {
    const keyDL = (s: CubeState) => `${findEdge(s, cD, cL).slotIdx}`;
    const visited = new Set<string>([keyDL(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const m of RUL_MOVES) {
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

  // 2. Solve Left F2L pairs: DLF+FL (slot 5/9) then DBL+BL (slot 6/10) using pure <L, U, R>
  const solveLeftPair = (
    cSlotIdx: number,
    eSlotIdx: number,
    c1: SolidColor,
    c2: SolidColor,
    e1: SolidColor,
    e2: SolidColor,
    isSecond: boolean,
  ) => {
    const isPairDone = (s: CubeState) => {
      const cl = findCorner(s, cD, c1, c2);
      const el = findEdge(s, e1, e2);
      return cl.slotIdx === cSlotIdx && cl.twist === 0 && el.slotIdx === eSlotIdx && !el.flipped;
    };

    if (isPairDone(state)) return;

    // Pop from R slots or opposite L slot if trapped
    for (let pass = 0; pass < 3; pass++) {
      const cl = findCorner(state, cD, c1, c2);
      const el = findEdge(state, e1, e2);
      const cs = CANON_CORNER_SLOTS[cl.slotIdx];
      const es = CANON_EDGE_SLOTS[el.slotIdx];

      let popMoves: Move[] | null = null;
      if (cs.layer === 'D' && cs.yQuad === 0) popMoves = ['R', 'U', "R'"];
      else if (cs.layer === 'D' && cs.yQuad === 3) popMoves = ["R'", 'U', 'R'];
      else if (!isSecond && cs.layer === 'D' && cs.yQuad === 2) popMoves = ['L', 'U', "L'"];
      else if (es.name === 'FR') popMoves = ['R', 'U', "R'"];
      else if (es.name === 'BR') popMoves = ["R'", 'U', 'R'];
      else if (es.name === 'DR') popMoves = ['R2'];
      else if (!isSecond && es.name === 'BL') popMoves = ['L', 'U', "L'"];

      if (!popMoves) break;
      emit(popMoves);
    }

    if (isPairDone(state)) return;

    const uSetups: Move[][] = [[], ['U'], ["U'"], ['U2']];
    const leftTrigs: Move[][] = isSecond
      ? [
          ['L', 'U', "L'"],
          ['L', "U'", "L'"],
          ['L', 'U2', "L'"],
        ]
      : [
          ["L'", 'U', 'L'],
          ["L'", "U'", 'L'],
          ["L'", 'U2', 'L'],
          ['L', 'U', "L'"],
          ['L', "U'", "L'"],
          ['L', 'U2', "L'"],
        ];
    const macros: Move[][] = [];
    for (const u of uSetups) {
      for (const tr of leftTrigs) {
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
        if (isPairDone(nxt)) {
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
      `ZZ Left F2L pair BFS failed (isSecond=${isSecond}): corner=${JSON.stringify(findCorner(state, cD, c1, c2))} edge=${JSON.stringify(findEdge(state, e1, e2))} visited=${visited.size}`,
    );
  };

  solveLeftPair(5, 9, cL, cF, cF, cL, false);
  solveLeftPair(6, 10, cB, cL, cB, cL, true);

  // 3. Place DR edge using pure 2-gen <R, U>
  if (!(state[32] === cD && state[16] === cR)) {
    const keyDR = (s: CubeState) => `${findEdge(s, cD, cR).slotIdx}`;
    const visited = new Set<string>([keyDR(state)]);
    const queue: { s: CubeState; seq: Move[] }[] = [{ s: state, seq: [] }];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      let done = false;
      for (const m of RU_MOVES) {
        const nxt = applyMove(cur.s, m);
        if (nxt[32] === cD && nxt[16] === cR) {
          emit([...cur.seq, m]);
          done = true;
          break;
        }
        const k = keyDR(nxt);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ s: nxt, seq: [...cur.seq, m] });
        }
      }
      if (done) break;
    }
  }

  // 4. Solve Right F2L pairs: DFR+FR (4/8) then DRB+BR (7/11) using pure 2-gen <R, U>
  const solveRightPair = (
    cSlotIdx: number,
    eSlotIdx: number,
    c1: SolidColor,
    c2: SolidColor,
    e1: SolidColor,
    e2: SolidColor,
    isSecond: boolean,
  ) => {
    const isPairDone = (s: CubeState) => {
      const cl = findCorner(s, cD, c1, c2);
      const el = findEdge(s, e1, e2);
      return cl.slotIdx === cSlotIdx && cl.twist === 0 && el.slotIdx === eSlotIdx && !el.flipped;
    };

    if (isPairDone(state)) return;

    if (!isSecond) {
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

    if (isPairDone(state)) return;

    const uSetups: Move[][] = [[], ['U'], ["U'"], ['U2']];
    const rightTrigs: Move[][] = isSecond
      ? [
          ["R'", 'U', 'R'],
          ["R'", "U'", 'R'],
          ["R'", 'U2', 'R'],
        ]
      : [
          ['R', 'U', "R'"],
          ['R', "U'", "R'"],
          ['R', 'U2', "R'"],
          ["R'", 'U', 'R'],
          ["R'", "U'", 'R'],
          ["R'", 'U2', 'R'],
        ];
    const macros: Move[][] = [];
    for (const u of uSetups) {
      for (const tr of rightTrigs) {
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
        if (isPairDone(nxt)) {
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
    throw new Error('ZZ Right F2L pair BFS failed');
  };

  solveRightPair(4, 8, cF, cR, cF, cR, false);
  solveRightPair(7, 11, cR, cB, cB, cR, true);

  return { state, moves };
}

export function solveZZ(state: CubeState, startColor: SolidColor = 'W'): MultiStageSolution {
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
          id: 'zz-eoline',
          titleVi: 'Bước 1: EOLine (Định hướng 12 cạnh + Đường thẳng đáy)',
          titleEn: 'Step 1: EOLine',
          descriptionVi: 'Định hướng toàn bộ 12 cạnh và xếp DF/DB.',
          descriptionEn: 'Orient all 12 edges and place DF/DB.',
          moves: [],
        },
        {
          stepNumber: 2,
          id: 'zz-f2l',
          titleVi: 'Bước 2: ZZ-F2L (<L, U, R> thuần)',
          titleEn: 'Step 2: ZZ-F2L (<L, U, R> only)',
          descriptionVi: 'Hoàn thiện 2 khối trái phải chỉ dùng U, R, L.',
          descriptionEn: 'Build left and right blocks using only L, U, R.',
          moves: [],
        },
        {
          stepNumber: 3,
          id: 'zz-ocll',
          titleVi: 'Bước 3: OCLL (Chữ thập Vàng tự có sẵn)',
          titleEn: 'Step 3: OCLL (Cross already solved)',
          descriptionVi: 'Xoay hướng 4 góc mặt trên.',
          descriptionEn: 'Orient the 4 top corners in 1 look.',
          moves: [],
        },
        {
          stepNumber: 4,
          id: 'zz-pll',
          titleVi: 'Bước 4: PLL (Hoán vị tầng cuối)',
          titleEn: 'Step 4: PLL',
          descriptionVi: 'Hoán vị góc và cạnh hoàn tất khối.',
          descriptionEn: 'Permute last-layer corners and edges.',
          moves: [],
        },
      ],
    };
  }

  const { canonicalToActual, canonicalState } = buildFrameMapping(state, startColor);

  const eoRes = solveEOLine(canonicalState);
  const f2lRes = solveZZF2L(eoRes.state);
  // Note: Yellow cross is automatically oriented after EOLine + <L,U,R> F2L!
  const ocllRes = solveCanonicalOcll(f2lRes.state);
  const pllRes = solveCanonicalPll(ocllRes.state);

  const stageDefs: Omit<SolverStage, 'moves'>[] = [
    {
      stepNumber: 1,
      id: 'zz-eoline',
      titleVi: 'Bước 1: EOLine (Định hướng 12 cạnh + DF/DB)',
      titleEn: 'Step 1: EOLine (Edge Orientation + Line)',
      descriptionVi: 'Định hướng toàn bộ 12 cạnh để phần còn lại không cần xoay F/B, kèm đường thẳng DF-DB.',
      descriptionEn: 'Orient all 12 edges and solve DF/DB so the rest of the cube stays <L, U, R>-solvable.',
    },
    {
      stepNumber: 2,
      id: 'zz-f2l',
      titleVi: 'Bước 2: ZZ-F2L (Chỉ dùng L, U, R)',
      titleEn: 'Step 2: ZZ-F2L (<L, U, R> Blockbuilding)',
      descriptionVi: 'Xây dựng khối trái và khối phải hoàn chỉnh chỉ bằng 3 mặt L, U, R.',
      descriptionEn: 'Build the left and right 1x2x3 blocks using only L, U, and R turns.',
    },
    {
      stepNumber: 3,
      id: 'zz-ocll',
      titleVi: 'Bước 3: OCLL (Chữ thập Vàng có sẵn!)',
      titleEn: 'Step 3: OCLL (Yellow Cross Pre-solved!)',
      descriptionVi: 'Vì 12 cạnh đã định hướng từ Bước 1, chữ thập Vàng luôn sẵn sàng để xoay hướng 4 góc trong 1 bước.',
      descriptionEn: 'Because all edges were pre-oriented in Step 1, the yellow cross is already done — orient corners in 1 look.',
    },
    {
      stepNumber: 4,
      id: 'zz-pll',
      titleVi: 'Bước 4: PLL (Hoán vị tầng cuối)',
      titleEn: 'Step 4: PLL (Permute Last Layer)',
      descriptionVi: 'Hoán vị góc và cạnh tầng trên để hoàn thành khối Rubik.',
      descriptionEn: 'Permute last-layer corners and edges to finish the cube.',
    },
  ];

  const rawStages: Move[][] = [eoRes.moves, f2lRes.moves, ocllRes.moves, pllRes.moves];
  const stages: SolverStage[] = stageDefs.map((meta, idx) => ({
    ...meta,
    moves: optimizeMoves(mapMovesToActual(rawStages[idx], canonicalToActual)),
  }));

  const moves = optimizeMoves(stages.flatMap((s) => s.moves));
  return { moves, stages };
}
