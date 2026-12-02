import {
  CENTER_INDICES,
  CubeState,
  DEFAULT_FACE_COLOR,
  FACE_NORMALS,
  FACE_ORDER,
  FaceName,
  Move,
  SolidColor,
  Vec3,
  applyMoves,
  parseMove,
  parseMoveSequence,
} from './cubeModel';

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vecToFace(v: Vec3): FaceName {
  for (const f of FACE_ORDER) {
    const n = FACE_NORMALS[f];
    if (n[0] === v[0] && n[1] === v[1] && n[2] === v[2]) return f;
  }
  throw new Error(`Invalid normal vector ${v.join(',')}`);
}

const Y_CW_MAP: Record<FaceName, FaceName> = {
  U: 'U',
  D: 'D',
  F: 'L',
  L: 'B',
  B: 'R',
  R: 'F',
};

export function rotateFaceY(face: FaceName, yTurns: number): FaceName {
  let f = face;
  const t = ((yTurns % 4) + 4) % 4;
  for (let i = 0; i < t; i++) {
    f = Y_CW_MAP[f];
  }
  return f;
}

export function rotateAlgY(alg: string | readonly Move[], yTurns: number): Move[] {
  const seq = typeof alg === 'string' ? parseMoveSequence(alg) : alg;
  return seq.map((m) => {
    const { face, modifier } = parseMove(m);
    return `${rotateFaceY(face, yTurns)}${modifier}` as Move;
  });
}

/**
 * Build a rigid face mapping where canonical 'D' corresponds to the face holding startColor (default 'W').
 */
export function buildFrameMapping(
  state: CubeState,
  startColor: SolidColor = 'W',
): {
  canonicalToActual: Record<FaceName, FaceName>;
  canonicalState: CubeState;
} {
  let startFace: FaceName = 'D';
  for (const face of FACE_ORDER) {
    if (state[CENTER_INDICES[face]] === startColor) {
      startFace = face;
      break;
    }
  }

  const actualDNormal = FACE_NORMALS[startFace];
  const candidateF: FaceName = Math.abs(dot(FACE_NORMALS.F, actualDNormal)) === 0 ? 'F' : 'U';
  const actualFNormal = FACE_NORMALS[candidateF];
  const actualUNormal: Vec3 = [-actualDNormal[0], -actualDNormal[1], -actualDNormal[2]];
  const actualRNormal = cross(actualUNormal, actualFNormal);

  const canonicalToActual: Record<FaceName, FaceName> = {
    D: startFace,
    U: vecToFace(actualUNormal),
    F: candidateF,
    B: vecToFace([-actualFNormal[0], -actualFNormal[1], -actualFNormal[2]]),
    R: vecToFace(actualRNormal),
    L: vecToFace([-actualRNormal[0], -actualRNormal[1], -actualRNormal[2]]),
  };

  const actualColorToCanonicalColor = new Map<SolidColor, SolidColor>();
  for (const canonFace of FACE_ORDER) {
    const actualFace = canonicalToActual[canonFace];
    const actualCenterColor = state[CENTER_INDICES[actualFace]] as SolidColor;
    actualColorToCanonicalColor.set(actualCenterColor, DEFAULT_FACE_COLOR[canonFace]);
  }

  const canonicalState = new Array<SolidColor>(54);
  const rotVec = (v: Vec3): Vec3 => {
    const r = actualRNormal;
    const u = actualUNormal;
    const f = actualFNormal;
    return [
      v[0] * r[0] + v[1] * u[0] + v[2] * f[0],
      v[0] * r[1] + v[1] * u[1] + v[2] * f[1],
      v[0] * r[2] + v[1] * u[2] + v[2] * f[2],
    ];
  };

  const getPos = (face: FaceName, row: number, col: number): Vec3 => {
    switch (face) {
      case 'U':
        return [col - 1, 1, row - 1];
      case 'R':
        return [1, 1 - row, 1 - col];
      case 'F':
        return [col - 1, 1 - row, 1];
      case 'D':
        return [col - 1, -1, 1 - row];
      case 'L':
        return [-1, 1 - row, col - 1];
      case 'B':
        return [1 - col, 1 - row, -1];
    }
  };

  const actualLookup = new Map<string, SolidColor>();
  FACE_ORDER.forEach((face, fIdx) => {
    const n = FACE_NORMALS[face];
    for (let i = 0; i < 9; i++) {
      const pos = getPos(face, Math.floor(i / 3), i % 3);
      actualLookup.set(`${pos.join(',')}|${n.join(',')}`, state[fIdx * 9 + i] as SolidColor);
    }
  });

  FACE_ORDER.forEach((canonFace, fIdx) => {
    const canonN = FACE_NORMALS[canonFace];
    for (let i = 0; i < 9; i++) {
      const canonPos = getPos(canonFace, Math.floor(i / 3), i % 3);
      const actPos = rotVec(canonPos);
      const actN = rotVec(canonN);
      const rawColor = actualLookup.get(`${actPos.join(',')}|${actN.join(',')}`)!;
      canonicalState[fIdx * 9 + i] = actualColorToCanonicalColor.get(rawColor)!;
    }
  });

  return { canonicalToActual, canonicalState };
}

export const CANON_EDGE_SLOTS: readonly {
  name: string;
  layer: 'U' | 'M' | 'D';
  facelets: readonly [number, number];
  yQuad?: 0 | 1 | 2 | 3; // 0=F, 1=L, 2=B, 3=R
}[] = [
  { name: 'UF', layer: 'U', facelets: [7, 19], yQuad: 0 },
  { name: 'UL', layer: 'U', facelets: [3, 37], yQuad: 1 },
  { name: 'UB', layer: 'U', facelets: [1, 46], yQuad: 2 },
  { name: 'UR', layer: 'U', facelets: [5, 10], yQuad: 3 },
  { name: 'DF', layer: 'D', facelets: [28, 25], yQuad: 0 },
  { name: 'DL', layer: 'D', facelets: [30, 43], yQuad: 1 },
  { name: 'DB', layer: 'D', facelets: [34, 52], yQuad: 2 },
  { name: 'DR', layer: 'D', facelets: [32, 16], yQuad: 3 },
  { name: 'FR', layer: 'M', facelets: [23, 12] },
  { name: 'FL', layer: 'M', facelets: [21, 41] },
  { name: 'BL', layer: 'M', facelets: [50, 39] },
  { name: 'BR', layer: 'M', facelets: [48, 14] },
];

export const CANON_CORNER_SLOTS: readonly {
  name: string;
  layer: 'U' | 'D';
  facelets: readonly [number, number, number];
  yQuad: 0 | 1 | 2 | 3; // 0=DFR/URF, 1=DLF/UFL, 2=DBL/ULB, 3=DRB/UBR
}[] = [
  { name: 'URF', layer: 'U', facelets: [8, 9, 20], yQuad: 0 },
  { name: 'UFL', layer: 'U', facelets: [6, 18, 38], yQuad: 1 },
  { name: 'ULB', layer: 'U', facelets: [0, 36, 47], yQuad: 2 },
  { name: 'UBR', layer: 'U', facelets: [2, 45, 11], yQuad: 3 },
  { name: 'DFR', layer: 'D', facelets: [29, 26, 15], yQuad: 0 },
  { name: 'DLF', layer: 'D', facelets: [27, 44, 24], yQuad: 1 },
  { name: 'DBL', layer: 'D', facelets: [33, 53, 42], yQuad: 2 },
  { name: 'DRB', layer: 'D', facelets: [35, 17, 51], yQuad: 3 },
];

export function findEdge(
  state: CubeState,
  cA: SolidColor,
  cB: SolidColor,
): { slotIdx: number; flipped: boolean } {
  for (let i = 0; i < CANON_EDGE_SLOTS.length; i++) {
    const [f0, f1] = CANON_EDGE_SLOTS[i].facelets;
    if (state[f0] === cA && state[f1] === cB) return { slotIdx: i, flipped: false };
    if (state[f0] === cB && state[f1] === cA) return { slotIdx: i, flipped: true };
  }
  throw new Error(`Edge (${cA}, ${cB}) not found`);
}

export function findCorner(
  state: CubeState,
  cUD: SolidColor,
  c1: SolidColor,
  c2: SolidColor,
): { slotIdx: number; twist: 0 | 1 | 2 } {
  for (let i = 0; i < CANON_CORNER_SLOTS.length; i++) {
    const [f0, f1, f2] = CANON_CORNER_SLOTS[i].facelets;
    const a = state[f0];
    const b = state[f1];
    const c = state[f2];
    if (a === cUD && b === c1 && c === c2) return { slotIdx: i, twist: 0 };
    if (b === cUD && c === c1 && a === c2) return { slotIdx: i, twist: 1 };
    if (c === cUD && a === c1 && b === c2) return { slotIdx: i, twist: 2 };
  }
  throw new Error(`Corner (${cUD}, ${c1}, ${c2}) not found`);
}

export function mapMovesToActual(
  moves: readonly Move[],
  canonicalToActual: Record<FaceName, FaceName>,
): Move[] {
  return moves.map((m) => {
    const { face, modifier } = parseMove(m);
    return `${canonicalToActual[face]}${modifier}` as Move;
  });
}

/**
 * Shared D-layer Cross solver in canonical frame (D is cross face).
 */
export function solveCanonicalCross(initialState: CubeState): {
  state: CubeState;
  moves: Move[];
} {
  let state = initialState.slice();
  const moves: Move[] = [];
  const emit = (seq: Move[]) => {
    if (seq.length === 0) return;
    state = applyMoves(state, seq);
    moves.push(...seq);
  };

  const cD = DEFAULT_FACE_COLOR.D;
  const sideSpecs: { quad: 0 | 1 | 2 | 3; face: FaceName; color: SolidColor }[] = [
    { quad: 0, face: 'F', color: DEFAULT_FACE_COLOR.F },
    { quad: 1, face: 'L', color: DEFAULT_FACE_COLOR.L },
    { quad: 2, face: 'B', color: DEFAULT_FACE_COLOR.B },
    { quad: 3, face: 'R', color: DEFAULT_FACE_COLOR.R },
  ];

  for (const spec of sideSpecs) {
    let loc = findEdge(state, cD, spec.color);
    let slot = CANON_EDGE_SLOTS[loc.slotIdx];

    if (slot.layer === 'D' && slot.yQuad === spec.quad && !loc.flipped) {
      continue;
    }

    if (slot.layer === 'D') {
      const faceAtSlot = sideSpecs[slot.yQuad!].face;
      emit([`${faceAtSlot}2` as Move]);
    } else if (slot.layer === 'M') {
      const extractMap: Record<string, string> = {
        FR: "R U R'",
        FL: "F U F'",
        BL: "L U L'",
        BR: "B U B'",
      };
      emit(parseMoveSequence(extractMap[slot.name]));
    }

    loc = findEdge(state, cD, spec.color);
    slot = CANON_EDGE_SLOTS[loc.slotIdx];
    const diff = ((spec.quad - slot.yQuad!) % 4 + 4) % 4;
    if (diff === 1) emit(['U']);
    else if (diff === 2) emit(['U2']);
    else if (diff === 3) emit(["U'"]);

    loc = findEdge(state, cD, spec.color);
    if (!loc.flipped) {
      emit([`${spec.face}2` as Move]);
    } else {
      emit(rotateAlgY("U' R' F R", spec.quad));
    }
  }

  return { state, moves };
}

/**
 * Shared 2-Look OLL Edge Cross + OCLL (7-case 1-alg) solver in canonical frame.
 */
const OCLL_ALGS: readonly Move[][] = [
  parseMoveSequence("R U R' U R U2 R'"), // Sune
  parseMoveSequence("R U2 R' U' R U' R'"), // Anti-Sune
  parseMoveSequence("R U R' U R U' R' U R U2 R'"), // H
  parseMoveSequence("R U2 R2 U' R2 U' R2 U2 R"), // Pi
  parseMoveSequence("R2 D R' U2 R D' R' U2 R'"), // U
  parseMoveSequence("L F R' F' L' F R F'"), // T
  parseMoveSequence("F R' F' L F R F' L'"), // L
];

export function isUCornersOriented(state: CubeState): boolean {
  const cU = DEFAULT_FACE_COLOR.U;
  return state[0] === cU && state[2] === cU && state[6] === cU && state[8] === cU;
}

export function isUCrossOriented(state: CubeState): boolean {
  const cU = DEFAULT_FACE_COLOR.U;
  return state[1] === cU && state[3] === cU && state[5] === cU && state[7] === cU;
}

export function solveCanonicalOllEdges(initialState: CubeState): {
  state: CubeState;
  moves: Move[];
} {
  let state = initialState.slice();
  const moves: Move[] = [];
  const cU = DEFAULT_FACE_COLOR.U;
  const emit = (seq: Move[]) => {
    state = applyMoves(state, seq);
    moves.push(...seq);
  };

  let guard = 0;
  while (guard++ < 6) {
    const m = {
      F: state[7] === cU,
      L: state[3] === cU,
      B: state[1] === cU,
      R: state[5] === cU,
    };
    const count = (m.F ? 1 : 0) + (m.L ? 1 : 0) + (m.B ? 1 : 0) + (m.R ? 1 : 0);
    if (count === 4) break;
    if (count === 0) {
      emit(parseMoveSequence("F R U R' U' F'"));
      continue;
    }
    if (m.L && m.R) {
      emit(parseMoveSequence("F R U R' U' F'"));
    } else if (m.F && m.B) {
      emit(['U', ...parseMoveSequence("F R U R' U' F'")]);
    } else {
      if (m.B && m.R) emit(["U'"]);
      else if (m.R && m.F) emit(['U2']);
      else if (m.F && m.L) emit(['U']);
      emit(parseMoveSequence("F U R U' R' F'"));
    }
  }

  return { state, moves };
}

/**
 * Solves all 4 U corners orientation in 1 look (after U cross is oriented).
 */
export function solveCanonicalOcll(initialState: CubeState): {
  state: CubeState;
  moves: Move[];
} {
  if (isUCornersOriented(initialState)) {
    return { state: initialState.slice(), moves: [] };
  }

  for (let y = 0; y < 4; y++) {
    for (const alg of OCLL_ALGS) {
      const candidate = rotateAlgY(alg, y);
      const next = applyMoves(initialState, candidate);
      if (isUCornersOriented(next)) {
        return { state: next, moves: candidate };
      }
    }
  }

  // Fallback Sune loop if ever needed
  let state = initialState.slice();
  const moves: Move[] = [];
  const cU = DEFAULT_FACE_COLOR.U;
  let guard = 0;
  while (!isUCornersOriented(state) && guard++ < 6) {
    const flags = [state[8] === cU, state[6] === cU, state[0] === cU, state[2] === cU];
    const count = flags.filter(Boolean).length;
    if (count === 1) {
      const q = flags.findIndex(Boolean);
      const diff = ((1 - q) % 4 + 4) % 4;
      const pre: Move[] = diff === 1 ? ['U'] : diff === 2 ? ['U2'] : diff === 3 ? ["U'"] : [];
      const seq = [...pre, ...OCLL_ALGS[0]];
      state = applyMoves(state, seq);
      moves.push(...seq);
    } else if (count === 0) {
      for (let t = 0; t < 4 && state[38] !== cU; t++) {
        state = applyMoves(state, ['U']);
        moves.push('U');
      }
      state = applyMoves(state, OCLL_ALGS[0]);
      moves.push(...OCLL_ALGS[0]);
    } else {
      for (let t = 0; t < 4 && state[18] !== cU; t++) {
        state = applyMoves(state, ['U']);
        moves.push('U');
      }
      state = applyMoves(state, OCLL_ALGS[0]);
      moves.push(...OCLL_ALGS[0]);
    }
  }

  return { state, moves };
}

/**
 * Solves last-layer permutation (corners + edges) using T-Perm, Y-Perm, Ua, Ub, H, Z.
 */
const T_PERM = parseMoveSequence("R U R' U' R' F R2 U' R' U' R U R' F'");
const Y_PERM = parseMoveSequence("F R U' R' U' R U R' F' R U R' U' R' F R F'");
const UA_PERM = parseMoveSequence("R U' R U R U R U' R' U' R2");
const UB_PERM = parseMoveSequence("R2 U R U R' U' R' U' R' U R'");
const H_PERM = parseMoveSequence("R2 U2 R U2 R2 U2 R2 U2 R U2 R2");
const Z_PERM = parseMoveSequence("R' U' R U' R U R U' R' U R U R2 U' R'");

export function solveCanonicalPll(initialState: CubeState): {
  state: CubeState;
  moves: Move[];
} {
  let state = initialState.slice();
  const moves: Move[] = [];
  const cF = DEFAULT_FACE_COLOR.F;
  const cL = DEFAULT_FACE_COLOR.L;
  const cB = DEFAULT_FACE_COLOR.B;
  const cR = DEFAULT_FACE_COLOR.R;

  const emit = (seq: Move[]) => {
    if (seq.length === 0) return;
    state = applyMoves(state, seq);
    moves.push(...seq);
  };

  // 1. Permute corners (headlights check)
  const hl = () => ({
    F: state[18] === state[20],
    L: state[36] === state[38],
    B: state[45] === state[47],
    R: state[9] === state[11],
  });

  const h0 = hl();
  if (!(h0.F && h0.L && h0.B && h0.R)) {
    if (h0.F || h0.L || h0.B || h0.R) {
      if (h0.F) emit(['U']);
      else if (h0.R) emit(['U2']);
      else if (h0.B) emit(["U'"]);
      emit(T_PERM);
    } else {
      emit(Y_PERM);
    }
  }

  // Align corners to side centers
  for (let t = 0; t < 4 && state[18] !== cF; t++) {
    emit(['U']);
  }

  // 2. Permute edges in 1 look (try Ua/Ub at rotated angles, H-Perm, Z-Perm)
  const isSolvedTop = (s: CubeState) =>
    s[18] === cF && s[19] === cF && s[20] === cF &&
    s[36] === cL && s[37] === cL && s[38] === cL &&
    s[45] === cB && s[46] === cB && s[47] === cB &&
    s[9] === cR && s[10] === cR && s[11] === cR;

  if (!isSolvedTop(state)) {
    let solved1Look = false;
    const candidates: Move[][] = [
      H_PERM,
      Z_PERM,
      rotateAlgY(Z_PERM, 1),
      ...[0, 1, 2, 3].flatMap((y) => [rotateAlgY(UA_PERM, y), rotateAlgY(UB_PERM, y)]),
    ];
    for (const cand of candidates) {
      const next = applyMoves(state, cand);
      if (isSolvedTop(next)) {
        emit(cand);
        solved1Look = true;
        break;
      }
    }

    if (!solved1Look) {
      // Safe fallback loop
      let guard = 0;
      while (!isSolvedTop(state) && guard++ < 3) {
        emit(UA_PERM);
        for (const y of [0, 1, 2, 3]) {
          for (const base of [UA_PERM, UB_PERM]) {
            const c = rotateAlgY(base, y);
            if (isSolvedTop(applyMoves(state, c))) {
              emit(c);
              break;
            }
          }
          if (isSolvedTop(state)) break;
        }
      }
    }
  }

  return { state, moves };
}
