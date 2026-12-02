import {
  CubeState,
  DEFAULT_FACE_COLOR,
  Move,
  SolidColor,
  applyMoves,
  isSolvedCube,
  parseMoveSequence,
} from './cubeModel';
import { optimizeMoves } from './moveOptimizer';
import {
  CANON_CORNER_SLOTS,
  CANON_EDGE_SLOTS,
  buildFrameMapping,
  findCorner,
  findEdge,
  mapMovesToActual,
  rotateAlgY,
  rotateFaceY,
  solveCanonicalCross,
  solveCanonicalOcll,
  solveCanonicalOllEdges,
  solveCanonicalPll,
} from './solverUtils';
import { validateCube } from './validator';

export interface SolverStage {
  stepNumber: number;
  id: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  moves: Move[];
}

export interface MultiStageSolution {
  moves: Move[];
  stages: SolverStage[];
}

const F2L_SPECS: readonly {
  quad: 0 | 1 | 2 | 3;
  cSlotIdx: number;
  eSlotIdx: number;
  c1: SolidColor;
  c2: SolidColor;
  e1: SolidColor;
  e2: SolidColor;
}[] = [
  { quad: 0, cSlotIdx: 4, eSlotIdx: 8, c1: DEFAULT_FACE_COLOR.F, c2: DEFAULT_FACE_COLOR.R, e1: DEFAULT_FACE_COLOR.F, e2: DEFAULT_FACE_COLOR.R }, // DFR + FR
  { quad: 1, cSlotIdx: 5, eSlotIdx: 9, c1: DEFAULT_FACE_COLOR.L, c2: DEFAULT_FACE_COLOR.F, e1: DEFAULT_FACE_COLOR.F, e2: DEFAULT_FACE_COLOR.L }, // DLF + FL
  { quad: 2, cSlotIdx: 6, eSlotIdx: 10, c1: DEFAULT_FACE_COLOR.B, c2: DEFAULT_FACE_COLOR.L, e1: DEFAULT_FACE_COLOR.B, e2: DEFAULT_FACE_COLOR.L }, // DBL + BL
  { quad: 3, cSlotIdx: 7, eSlotIdx: 11, c1: DEFAULT_FACE_COLOR.R, c2: DEFAULT_FACE_COLOR.B, e1: DEFAULT_FACE_COLOR.B, e2: DEFAULT_FACE_COLOR.R }, // DRB + BR
];

function solveSingleF2LPair(initialState: CubeState, quad: 0 | 1 | 2 | 3): {
  state: CubeState;
  moves: Move[];
} {
  const cD = DEFAULT_FACE_COLOR.D;
  const spec = F2L_SPECS[quad];

  let state = initialState.slice();
  const prefixMoves: Move[] = [];

  const isSolvedPair = (s: CubeState) => {
    const cLoc = findCorner(s, cD, spec.c1, spec.c2);
    const eLoc = findEdge(s, spec.e1, spec.e2);
    return (
      cLoc.slotIdx === spec.cSlotIdx &&
      cLoc.twist === 0 &&
      eLoc.slotIdx === spec.eSlotIdx &&
      !eLoc.flipped
    );
  };

  if (isSolvedPair(state)) {
    return { state, moves: [] };
  }

  // Step A: Ensure neither target corner nor target edge is trapped in another unsolved F2L slot (s !== quad)
  for (let pass = 0; pass < 3; pass++) {
    const cLoc = findCorner(state, cD, spec.c1, spec.c2);
    const eLoc = findEdge(state, spec.e1, spec.e2);

    const cSlot = CANON_CORNER_SLOTS[cLoc.slotIdx];
    const eSlot = CANON_EDGE_SLOTS[eLoc.slotIdx];

    let popQuad: number | null = null;
    if (cSlot.layer === 'D' && cSlot.yQuad !== quad) {
      popQuad = cSlot.yQuad;
    } else if (eSlot.layer === 'M') {
      const mQuadMap: Record<string, number> = { FR: 0, FL: 1, BL: 2, BR: 3 };
      const eq = mQuadMap[eSlot.name];
      if (eq !== quad) popQuad = eq;
    }

    if (popQuad === null) break;

    const rFace = rotateFaceY('R', popQuad);
    const candidates: Move[][] = [
      [rFace, 'U', `${rFace}'` as Move],
      [rFace, "U'", `${rFace}'` as Move],
      [rFace, 'U2', `${rFace}'` as Move],
    ];
    let chosen = candidates[0];
    for (const cand of candidates) {
      const nxt = applyMoves(state, cand);
      const nc = findCorner(nxt, cD, spec.c1, spec.c2);
      const ne = findEdge(nxt, spec.e1, spec.e2);
      const ncInOther = CANON_CORNER_SLOTS[nc.slotIdx].layer === 'D' && CANON_CORNER_SLOTS[nc.slotIdx].yQuad !== quad;
      const neInOther = CANON_EDGE_SLOTS[ne.slotIdx].layer === 'M' && ne.slotIdx !== spec.eSlotIdx;
      if (!ncInOther && !neInOther) {
        chosen = cand;
        break;
      }
    }
    state = applyMoves(state, chosen);
    prefixMoves.push(...chosen);
  }

  if (isSolvedPair(state)) {
    return { state, moves: prefixMoves };
  }

  // Step B: Targeted BFS using slot-preserving triggers on {U, slot quad}
  // All 6 base triggers preserve Cross and the other 3 F2L slots.
  const baseTriggers: Move[][] = [
    rotateAlgY("R U R'", quad),
    rotateAlgY("R U' R'", quad),
    rotateAlgY("R U2 R'", quad),
    rotateAlgY("F' U F", quad),
    rotateAlgY("F' U' F", quad),
    rotateAlgY("F' U2 F", quad),
  ];

  const uSetups: Move[][] = [[], ['U'], ["U'"], ['U2']];
  const macroMoves: Move[][] = [];
  for (const u of uSetups) {
    for (const trig of baseTriggers) {
      macroMoves.push([...u, ...trig]);
    }
  }

  const getKey = (s: CubeState) => {
    const cLoc = findCorner(s, cD, spec.c1, spec.c2);
    const eLoc = findEdge(s, spec.e1, spec.e2);
    return `${cLoc.slotIdx}:${cLoc.twist}|${eLoc.slotIdx}:${eLoc.flipped ? 1 : 0}`;
  };

  interface Node {
    s: CubeState;
    seq: Move[];
  }

  const visited = new Set<string>([getKey(state)]);
  const queue: Node[] = [{ s: state, seq: [] }];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    for (const macro of macroMoves) {
      const nextState = applyMoves(cur.s, macro);
      if (isSolvedPair(nextState)) {
        return {
          state: nextState,
          moves: [...prefixMoves, ...cur.seq, ...macro],
        };
      }
      const key = getKey(nextState);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ s: nextState, seq: [...cur.seq, ...macro] });
      }
    }
  }

  throw new Error(`F2L BFS failed for slot ${quad}`);
}

export function solveCFOP(state: CubeState, startColor: SolidColor = 'W'): MultiStageSolution {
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
          id: 'cfop-cross',
          titleVi: 'Bước 1: Cross (Chữ thập đáy)',
          titleEn: 'Step 1: Cross',
          descriptionVi: 'Tạo chữ thập mặt đáy khớp tâm.',
          descriptionEn: 'Solve the 4 bottom cross edges.',
          moves: [],
        },
        {
          stepNumber: 2,
          id: 'cfop-f2l',
          titleVi: 'Bước 2: F2L (4 cặp Góc + Cạnh)',
          titleEn: 'Step 2: F2L (4 Corner-Edge Pairs)',
          descriptionVi: 'Ghép đồng thời 4 cặp góc-cạnh vào 2 tầng đầu.',
          descriptionEn: 'Pair and insert all 4 corner-edge pairs simultaneously.',
          moves: [],
        },
        {
          stepNumber: 3,
          id: 'cfop-oll',
          titleVi: 'Bước 3: 2-Look OLL (Định hướng tầng cuối)',
          titleEn: 'Step 3: 2-Look OLL',
          descriptionVi: 'Định hướng toàn bộ mặt trên đồng nhất 1 màu.',
          descriptionEn: 'Orient the entire last layer face.',
          moves: [],
        },
        {
          stepNumber: 4,
          id: 'cfop-pll',
          titleVi: 'Bước 4: PLL (Hoán vị tầng cuối)',
          titleEn: 'Step 4: PLL',
          descriptionVi: 'Hoán vị góc và cạnh tầng cuối hoàn thành khối.',
          descriptionEn: 'Permute last layer corners and edges.',
          moves: [],
        },
      ],
    };
  }

  const { canonicalToActual, canonicalState } = buildFrameMapping(state, startColor);

  // 1. Cross
  const crossRes = solveCanonicalCross(canonicalState);

  // 2. F2L (4 pairs)
  let cur = crossRes.state;
  const f2lMoves: Move[] = [];
  for (const quad of [0, 1, 2, 3] as const) {
    const pairRes = solveSingleF2LPair(cur, quad);
    cur = pairRes.state;
    f2lMoves.push(...pairRes.moves);
  }

  // 3. 2-Look OLL (Edges + OCLL 7 cases)
  const ollEdgeRes = solveCanonicalOllEdges(cur);
  const ocllRes = solveCanonicalOcll(ollEdgeRes.state);
  const ollMoves = [...ollEdgeRes.moves, ...ocllRes.moves];

  // 4. PLL
  const pllRes = solveCanonicalPll(ocllRes.state);

  const stageDefs: Omit<SolverStage, 'moves'>[] = [
    {
      stepNumber: 1,
      id: 'cfop-cross',
      titleVi: 'Bước 1: Cross (Chữ thập đáy)',
      titleEn: 'Step 1: Cross',
      descriptionVi: 'Giải 4 viên cạnh Trắng tạo chữ thập chuẩn xác ở mặt đáy.',
      descriptionEn: 'Solve the 4 white cross edges aligned with side centers.',
    },
    {
      stepNumber: 2,
      id: 'cfop-f2l',
      titleVi: 'Bước 2: F2L (4 cặp Góc + Cạnh)',
      titleEn: 'Step 2: F2L (First Two Layers)',
      descriptionVi: 'Ghép đôi từng viên góc và cạnh tương ứng để giải trọn 2 tầng đầu cùng lúc.',
      descriptionEn: 'Pair and insert all 4 corner-edge pairs into the first two layers.',
    },
    {
      stepNumber: 3,
      id: 'cfop-oll',
      titleVi: 'Bước 3: 2-Look OLL (Mặt Vàng)',
      titleEn: 'Step 3: 2-Look OLL',
      descriptionVi: 'Tạo chữ thập Vàng rồi dùng 1 trong 7 thế OCLL (Sune/Anti-Sune/H/Pi/U/T/L) để phủ kín mặt Vàng.',
      descriptionEn: 'Form the yellow cross then apply 1 of 7 OCLL algorithms to orient all corners.',
    },
    {
      stepNumber: 4,
      id: 'cfop-pll',
      titleVi: 'Bước 4: PLL (Hoán vị tầng cuối)',
      titleEn: 'Step 4: PLL (Permute Last Layer)',
      descriptionVi: 'Hoán vị góc (T/Y-Perm) và cạnh (Ua/Ub/H/Z-Perm) để hoàn thiện toàn khối.',
      descriptionEn: 'Permute last-layer corners (T/Y) and edges (Ua/Ub/H/Z) to solve the cube.',
    },
  ];

  const rawStages: Move[][] = [crossRes.moves, f2lMoves, ollMoves, pllRes.moves];

  const stages: SolverStage[] = stageDefs.map((meta, idx) => ({
    ...meta,
    moves: optimizeMoves(mapMovesToActual(rawStages[idx], canonicalToActual)),
  }));

  const moves = optimizeMoves(stages.flatMap((s) => s.moves));
  return { moves, stages };
}

// Keep unused import check happy if any
void parseMoveSequence;
