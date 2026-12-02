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
  isSolvedCube,
  parseMove,
  parseMoveSequence,
} from './cubeModel';
import { optimizeMoves } from './moveOptimizer';
import { validateCube } from './validator';

export interface LBLStage {
  stepNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  id: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  moves: Move[];
}

export interface LBLSolution {
  moves: Move[];
  stages: LBLStage[];
}

/**
 * Map every face on a canonical rotated cube (where D is the starting cross face, e.g. White)
 * back to the user's original face names via a rigid 3D rotation.
 */
function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecToFace(v: Vec3): FaceName {
  for (const f of FACE_ORDER) {
    const n = FACE_NORMALS[f];
    if (n[0] === v[0] && n[1] === v[1] && n[2] === v[2]) return f;
  }
  throw new Error(`Invalid normal vector ${v.join(',')}`);
}

/**
 * Rotate the canonical solver's move sequence around the Y axis (yRotation: 0, 1, 2, 3 quarter turns CW from top)
 */
const Y_CW_MAP: Record<FaceName, FaceName> = {
  U: 'U',
  D: 'D',
  F: 'L',
  L: 'B',
  B: 'R',
  R: 'F',
};

function rotateFaceY(face: FaceName, yTurns: number): FaceName {
  let f = face;
  const t = ((yTurns % 4) + 4) % 4;
  for (let i = 0; i < t; i++) {
    f = Y_CW_MAP[f];
  }
  return f;
}

function rotateAlgY(alg: string, yTurns: number): Move[] {
  return parseMoveSequence(alg).map((m) => {
    const { face, modifier } = parseMove(m);
    return `${rotateFaceY(face, yTurns)}${modifier}` as Move;
  });
}

/**
 * Build a rigid face mapping where canonical 'D' corresponds to the face holding targetStartColor (default 'W').
 */
function buildFrameMapping(
  state: CubeState,
  startColor: SolidColor = 'W',
): {
  canonicalToActual: Record<FaceName, FaceName>;
  canonicalState: CubeState;
} {
  // Find which face currently has startColor as center (fallback to D if not found)
  let startFace: FaceName = 'D';
  for (const face of FACE_ORDER) {
    if (state[CENTER_INDICES[face]] === startColor) {
      startFace = face;
      break;
    }
  }

  // Pick a canonical F face perpendicular to startFace (prefer 'F' if perpendicular, else 'U')
  const actualDNormal = FACE_NORMALS[startFace];
  const candidateF: FaceName = Math.abs(dot(FACE_NORMALS.F, actualDNormal)) === 0 ? 'F' : 'U';
  const actualFNormal = FACE_NORMALS[candidateF];
  const actualUNormal: Vec3 = [-actualDNormal[0], -actualDNormal[1], -actualDNormal[2]];
  // Note: in standard frame U=(0,1,0), F=(0,0,1), R=(1,0,0) = U x F
  const actualRNormal = cross(actualUNormal, actualFNormal);

  const canonicalToActual: Record<FaceName, FaceName> = {
    D: startFace,
    U: vecToFace(actualUNormal),
    F: candidateF,
    B: vecToFace([-actualFNormal[0], -actualFNormal[1], -actualFNormal[2]]),
    R: vecToFace(actualRNormal),
    L: vecToFace([-actualRNormal[0], -actualRNormal[1], -actualRNormal[2]]),
  };

  // Remap sticker colors so canonical frame has standard solved colors at each canonical face:
  // canonical D -> DEFAULT_FACE_COLOR.D ('Y' or whatever, let's just assign canonical face's default color)
  const actualColorToCanonicalColor = new Map<SolidColor, SolidColor>();
  for (const canonFace of FACE_ORDER) {
    const actualFace = canonicalToActual[canonFace];
    const actualCenterColor = state[CENTER_INDICES[actualFace]] as SolidColor;
    actualColorToCanonicalColor.set(actualCenterColor, DEFAULT_FACE_COLOR[canonFace]);
  }

  // Re-index stickers from actual facelets to canonical facelets
  // Since FaceName indices are ordered U(0..8), R(9..17), F(18..26), D(27..35), L(36..44), B(45..53),
  // we can use 3D position/normal mapping!
  const canonicalState = new Array<SolidColor>(54);
  // Build map from actual (pos, normal) -> sticker color in original state
  // Actually simpler: map each canonical facelet's (pos, normal) through the rotation matrix R: canonical -> actual!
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

  // Local helpers matching cubeModel.ts facelet coordinates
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

// Canonical slot indices in U(0..8), R(9..17), F(18..26), D(27..35), L(36..44), B(45..53)
const CANON_EDGE_SLOTS: readonly {
  name: string;
  layer: 'U' | 'M' | 'D';
  facelets: readonly [number, number];
  yQuad?: 0 | 1 | 2 | 3; // For U/D edges: 0=F, 1=L, 2=B, 3=R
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

const CANON_CORNER_SLOTS: readonly {
  name: string;
  layer: 'U' | 'D';
  facelets: readonly [number, number, number]; // [U/D, cw1, cw2]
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

function findEdge(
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

function findCorner(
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

function solveCanonicalLBL(initialState: CubeState): {
  stepMoves: [Move[], Move[], Move[], Move[], Move[], Move[], Move[]];
} {
  let state = initialState.slice();
  const stepMoves: [Move[], Move[], Move[], Move[], Move[], Move[], Move[]] = [
    [],
    [],
    [],
    [],
    [],
    [],
    [],
  ];

  const emit = (stepIdx: 0 | 1 | 2 | 3 | 4 | 5 | 6, moves: Move[]) => {
    if (moves.length === 0) return;
    state = applyMoves(state, moves);
    stepMoves[stepIdx].push(...moves);
  };

  const cD = DEFAULT_FACE_COLOR.D;
  const cU = DEFAULT_FACE_COLOR.U;
  const cF = DEFAULT_FACE_COLOR.F;
  const cL = DEFAULT_FACE_COLOR.L;
  const cB = DEFAULT_FACE_COLOR.B;
  const cR = DEFAULT_FACE_COLOR.R;

  const sideSpecs: { quad: 0 | 1 | 2 | 3; face: FaceName; color: SolidColor }[] = [
    { quad: 0, face: 'F', color: cF },
    { quad: 1, face: 'L', color: cL },
    { quad: 2, face: 'B', color: cB },
    { quad: 3, face: 'R', color: cR },
  ];

  // =========================================================================
  // STEP 1: D-Layer Cross (DF, DL, DB, DR)
  // =========================================================================
  for (const spec of sideSpecs) {
    let loc = findEdge(state, cD, spec.color);
    let slot = CANON_EDGE_SLOTS[loc.slotIdx];

    if (slot.layer === 'D' && slot.yQuad === spec.quad && !loc.flipped) {
      continue;
    }

    // Bring edge up to U layer without breaking already-solved D cross edges
    if (slot.layer === 'D') {
      // Because target specs are solved in order F, L, B, R, any earlier quad < spec.quad is solved,
      // and we can always move an unsolved D slot up via <face>2!
      const faceAtSlot = sideSpecs[slot.yQuad!].face;
      emit(0, [`${faceAtSlot}2` as Move]);
    } else if (slot.layer === 'M') {
      // Middle layer slots: FR (yQuad 0/3), FL (0/1), BL (1/2), BR (2/3)
      // Extract cleanly while preserving ALL D edges using <right> U <right>'
      const extractMap: Record<string, string> = {
        FR: "R U R'",
        FL: "F U F'",
        BL: "L U L'",
        BR: "B U B'",
      };
      emit(0, parseMoveSequence(extractMap[slot.name]));
    }

    // Now guaranteed in U layer
    loc = findEdge(state, cD, spec.color);
    slot = CANON_EDGE_SLOTS[loc.slotIdx];
    const diff = ((spec.quad - slot.yQuad!) % 4 + 4) % 4;
    if (diff === 1) emit(0, ['U']);
    else if (diff === 2) emit(0, ['U2']);
    else if (diff === 3) emit(0, ["U'"]);

    // Insert from U above target face into D
    loc = findEdge(state, cD, spec.color);
    if (!loc.flipped) {
      emit(0, [`${spec.face}2` as Move]);
    } else {
      // Flip-insert preserving all other 3 D edges: rotateAlgY("U' R' F R", spec.quad)
      emit(0, rotateAlgY("U' R' F R", spec.quad));
    }
  }

  // =========================================================================
  // STEP 2: D-Layer Corners (DFR, DLF, DBL, DRB)
  // =========================================================================
  const cornerSpecs: {
    quad: 0 | 1 | 2 | 3;
    c1: SolidColor;
    c2: SolidColor;
  }[] = [
    { quad: 0, c1: cF, c2: cR }, // DFR
    { quad: 1, c1: cL, c2: cF }, // DLF
    { quad: 2, c1: cB, c2: cL }, // DBL
    { quad: 3, c1: cR, c2: cB }, // DRB
  ];

  for (const spec of cornerSpecs) {
    let loc = findCorner(state, cD, spec.c1, spec.c2);
    let slot = CANON_CORNER_SLOTS[loc.slotIdx];

    if (slot.layer === 'D' && slot.yQuad === spec.quad && loc.twist === 0) {
      continue;
    }

    // If trapped in D layer, pop out to U layer cleanly without disturbing other D pieces
    if (slot.layer === 'D') {
      emit(1, rotateAlgY("R U R'", slot.yQuad));
    }

    // Rotate U until corner sits directly above target slot
    loc = findCorner(state, cD, spec.c1, spec.c2);
    slot = CANON_CORNER_SLOTS[loc.slotIdx];
    const diff = ((spec.quad - slot.yQuad) % 4 + 4) % 4;
    if (diff === 1) emit(1, ['U']);
    else if (diff === 2) emit(1, ['U2']);
    else if (diff === 3) emit(1, ["U'"]);

    // Insert corner according to where D sticker faces at URF (in local frame):
    // twist=0 -> D sticker on U; twist=1 -> D sticker on R (cw1); twist=2 -> D sticker on F (cw2)
    loc = findCorner(state, cD, spec.c1, spec.c2);
    if (loc.twist === 1) {
      emit(1, rotateAlgY("R U R'", spec.quad));
    } else if (loc.twist === 2) {
      emit(1, rotateAlgY("U R U' R'", spec.quad));
    } else {
      emit(1, rotateAlgY("R U2 R' U' R U R'", spec.quad));
    }
  }

  // =========================================================================
  // STEP 3: Middle Layer Edges (FR, FL, BL, BR)
  // =========================================================================
  const middleSpecs: {
    slotName: 'FR' | 'FL' | 'BL' | 'BR';
    cA: SolidColor; // Primary F/B color
    cB: SolidColor; // Secondary R/L color
    quadA: 0 | 1 | 2 | 3; // Face index for cA
    dir: 'right' | 'left';
  }[] = [
    { slotName: 'FR', cA: cF, cB: cR, quadA: 0, dir: 'left' }, // From F, R is to the right -> Wait! Look at F: R is right, L is left.
    // Let's check: from F (quad 0), R is quad 3! From L (quad 1), F is quad 0!
    // Wait: let's express each middle edge directly by which face has its front sticker:
    { slotName: 'FL', cA: cF, cB: cL, quadA: 0, dir: 'right' },
    { slotName: 'BL', cA: cB, cB: cL, quadA: 2, dir: 'left' },
    { slotName: 'BR', cA: cB, cB: cR, quadA: 2, dir: 'right' },
  ];

  // Clearer canonical specs for middle layer insertion:
  // When holding face `quad` in front:
  // - Right-insert places UF -> FR using "U R U' R' U' F' U F"
  // - Left-insert places UF -> FL using "U' L' U L U F U' F'"
  const isMiddleSolved = () => {
    const s = state;
    return (
      s[23] === cF && s[12] === cR &&
      s[21] === cF && s[41] === cL &&
      s[50] === cB && s[39] === cL &&
      s[48] === cB && s[14] === cR
    );
  };

  void middleSpecs;
  const middleTargets: { c1: SolidColor; c2: SolidColor; targetSlot: string }[] = [
    { c1: cF, c2: cR, targetSlot: 'FR' },
    { c1: cF, c2: cL, targetSlot: 'FL' },
    { c1: cB, c2: cL, targetSlot: 'BL' },
    { c1: cB, c2: cR, targetSlot: 'BR' },
  ];

  const faceForColor = (c: SolidColor): 0 | 1 | 2 | 3 => {
    if (c === cF) return 0;
    if (c === cL) return 1;
    if (c === cB) return 2;
    return 3;
  };

  let guard3 = 0;
  while (!isMiddleSolved() && guard3++ < 20) {
    // Prefer inserting a middle edge that is currently in U layer
    let inserted = false;
    for (const target of middleTargets) {
      const loc = findEdge(state, target.c1, target.c2);
      const slot = CANON_EDGE_SLOTS[loc.slotIdx];
      if (slot.layer !== 'U') continue;

      // Side color at U slot is at slot.facelets[1], top color is slot.facelets[0]
      const sideCol = state[slot.facelets[1]] as SolidColor;
      const topCol = state[slot.facelets[0]] as SolidColor;
      const sideQuad = faceForColor(sideCol);
      const topQuad = faceForColor(topCol);

      // Align edge above sideCol's face
      const diff = ((sideQuad - slot.yQuad!) % 4 + 4) % 4;
      if (diff === 1) emit(2, ['U']);
      else if (diff === 2) emit(2, ['U2']);
      else if (diff === 3) emit(2, ["U'"]);

      // Relative to sideQuad (facing front):
      // quad 0(F): left is 1(L), right is 3(R)
      if (((topQuad - sideQuad + 4) % 4) === 3) {
        // Insert to RIGHT
        emit(2, rotateAlgY("U R U' R' U' F' U F", sideQuad));
      } else {
        // Insert to LEFT
        emit(2, rotateAlgY("U' L' U L U F U' F'", sideQuad));
      }
      inserted = true;
      break;
    }

    if (!inserted) {
      // Pop out first unsolved/flipped middle edge
      const popMap: { slotIdx: number; quad: 0 | 1 | 2 | 3 }[] = [
        { slotIdx: 8, quad: 0 }, // FR -> right of F (0)
        { slotIdx: 9, quad: 1 }, // FL -> right of L (1)
        { slotIdx: 10, quad: 2 }, // BL -> right of B (2)
        { slotIdx: 11, quad: 3 }, // BR -> right of R (3)
      ];
      for (const p of popMap) {
        const t = middleTargets.find((mt) => mt.targetSlot === CANON_EDGE_SLOTS[p.slotIdx].name)!;
        const loc = findEdge(state, t.c1, t.c2);
        if (loc.slotIdx !== p.slotIdx || loc.flipped) {
          emit(2, rotateAlgY("U R U' R' U' F' U F", p.quad));
          break;
        }
      }
    }
  }

  // =========================================================================
  // STEP 4: U-Layer Cross (Yellow Cross)
  // =========================================================================
  const getUCrossMask = () => ({
    F: state[7] === cU,
    L: state[3] === cU,
    B: state[1] === cU,
    R: state[5] === cU,
  });

  let guard4 = 0;
  while (guard4++ < 6) {
    const m = getUCrossMask();
    const count = (m.F ? 1 : 0) + (m.L ? 1 : 0) + (m.B ? 1 : 0) + (m.R ? 1 : 0);
    if (count === 4) break;
    if (count === 0) {
      emit(3, parseMoveSequence("F R U R' U' F'"));
      continue;
    }
    // count === 2
    if (m.L && m.R) {
      // Horizontal line -> F R U R' U' F' solves cross directly
      emit(3, parseMoveSequence("F R U R' U' F'"));
    } else if (m.F && m.B) {
      emit(3, ['U']);
      emit(3, parseMoveSequence("F R U R' U' F'"));
    } else {
      // L-shape: position at L + B (U3 & U1), then apply F U R U' R' F'
      if (m.B && m.R) emit(3, ["U'"]);
      else if (m.R && m.F) emit(3, ['U2']);
      else if (m.F && m.L) emit(3, ['U']);
      emit(3, parseMoveSequence("F U R U' R' F'"));
    }
  }

  // =========================================================================
  // STEP 5: Orient U-Layer Corners (Yellow Face) via Sune (R U R' U R U2 R')
  // =========================================================================
  const getUCornerTopFlags = () => [
    state[8] === cU, // URF (quad 0)
    state[6] === cU, // UFL (quad 1)
    state[0] === cU, // ULB (quad 2)
    state[2] === cU, // UBR (quad 3)
  ];

  let guard5 = 0;
  while (guard5++ < 6) {
    const flags = getUCornerTopFlags();
    const count = flags.filter(Boolean).length;
    if (count === 4) break;

    if (count === 1) {
      // Put the 1 oriented corner at UFL (quad 1)
      const q = flags.findIndex(Boolean);
      const diff = ((1 - q) % 4 + 4) % 4;
      if (diff === 1) emit(4, ['U']);
      else if (diff === 2) emit(4, ['U2']);
      else if (diff === 3) emit(4, ["U'"]);
      emit(4, parseMoveSequence("R U R' U R U2 R'"));
    } else if (count === 0) {
      // Rotate U until L2 (index 38, left sticker of UFL) has cU
      for (let t = 0; t < 4; t++) {
        if (state[38] === cU) break;
        emit(4, ['U']);
      }
      emit(4, parseMoveSequence("R U R' U R U2 R'"));
    } else {
      // count === 2: Rotate U until F0 (index 18, front sticker of UFL) has cU
      for (let t = 0; t < 4; t++) {
        if (state[18] === cU) break;
        emit(4, ['U']);
      }
      emit(4, parseMoveSequence("R U R' U R U2 R'"));
    }
  }

  // =========================================================================
  // STEP 6: Permute U-Layer Corners (PLL Corners via T-Perm)
  // =========================================================================
  // Check headlights on each side (F: 18==20, L: 36==38, B: 45==47, R: 9==11)
  const T_PERM = parseMoveSequence("R U R' U' R' F R2 U' R' U' R U R' F'");
  const hasHeadlights = () => ({
    F: state[18] === state[20],
    L: state[36] === state[38],
    B: state[45] === state[47],
    R: state[9] === state[11],
  });

  let guard6 = 0;
  while (guard6++ < 3) {
    const hl = hasHeadlights();
    if (hl.F && hl.L && hl.B && hl.R) break;

    if (hl.F || hl.L || hl.B || hl.R) {
      // Put headlights on L face, then apply T-perm
      if (hl.F) emit(5, ['U']);
      else if (hl.R) emit(5, ['U2']);
      else if (hl.B) emit(5, ["U'"]);
      emit(5, T_PERM);
    } else {
      // Diagonal corner swap -> apply T-perm to create headlights
      emit(5, T_PERM);
    }
  }

  // =========================================================================
  // STEP 7: Align U Corners & Permute U Edges (Ua / Ub Perm)
  // =========================================================================
  for (let t = 0; t < 4; t++) {
    if (state[18] === cF) break;
    emit(6, ['U']);
  }

  const UA_PERM = parseMoveSequence("R U' R U R U R U' R' U' R2");
  const UB_PERM = parseMoveSequence("R2 U R U R' U' R' U' R' U R'");

  const isEdgeSolvedAt = (face: 'F' | 'L' | 'B' | 'R') => {
    if (face === 'F') return state[19] === cF;
    if (face === 'L') return state[37] === cL;
    if (face === 'B') return state[46] === cB;
    return state[10] === cR;
  };

  let guard7 = 0;
  while (!isSolvedCube(state) && guard7++ < 3) {
    const solvedF = isEdgeSolvedAt('F');
    const solvedL = isEdgeSolvedAt('L');
    const solvedB = isEdgeSolvedAt('B');
    const solvedR = isEdgeSolvedAt('R');

    if (solvedF && solvedL && solvedB && solvedR) break;

    if (solvedB) {
      if (isSolvedCube(applyMoves(state, UA_PERM))) emit(6, UA_PERM);
      else emit(6, UB_PERM);
    } else if (solvedF) {
      const candA = rotateAlgY("R U' R U R U R U' R' U' R2", 2);
      if (isSolvedCube(applyMoves(state, candA))) emit(6, candA);
      else emit(6, rotateAlgY("R2 U R U R' U' R' U' R' U R'", 2));
    } else if (solvedL) {
      const candA = rotateAlgY("R U' R U R U R U' R' U' R2", 3);
      if (isSolvedCube(applyMoves(state, candA))) emit(6, candA);
      else emit(6, rotateAlgY("R2 U R U R' U' R' U' R' U R'", 3));
    } else if (solvedR) {
      const candA = rotateAlgY("R U' R U R U R U' R' U' R2", 1);
      if (isSolvedCube(applyMoves(state, candA))) emit(6, candA);
      else emit(6, rotateAlgY("R2 U R U R' U' R' U' R' U R'", 1));
    } else {
      // H-perm or Z-perm (0 edges solved) -> one Ua creates a solved edge, then next iteration solves!
      emit(6, UA_PERM);
    }
  }

  return { stepMoves };
}

const STAGE_META: readonly {
  stepNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  id: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
}[] = [
  {
    stepNumber: 1,
    id: 'white-cross',
    titleVi: 'Bước 1: Chữ thập Trắng',
    titleEn: 'Step 1: White Cross',
    descriptionVi: 'Đưa 4 viên cạnh Trắng về đúng vị trí khớp màu với 4 mặt tâm xung quanh.',
    descriptionEn: 'Place the 4 white edges aligned with their side center colors.',
  },
  {
    stepNumber: 2,
    id: 'first-layer-corners',
    titleVi: 'Bước 2: Góc tầng 1 (Mặt Trắng)',
    titleEn: 'Step 2: First Layer Corners',
    descriptionVi: 'Hoàn thiện 4 viên góc mặt Trắng bằng công thức cơ bản R U R\' / U R U\' R\'.',
    descriptionEn: 'Complete the 4 white corners using basic R U R\' / U R U\' R\' triggers.',
  },
  {
    stepNumber: 3,
    id: 'middle-layer',
    titleVi: 'Bước 3: Tầng 2 (4 cạnh giữa)',
    titleEn: 'Step 3: Middle Layer Edges',
    descriptionVi: 'Đưa 4 viên cạnh không chứa màu Vàng từ tầng trên xuống đúng rãnh tầng giữa.',
    descriptionEn: 'Insert all 4 middle-layer edges without yellow into their slots.',
  },
  {
    stepNumber: 4,
    id: 'yellow-cross',
    titleVi: 'Bước 4: Chữ thập Vàng',
    titleEn: 'Step 4: Yellow Cross',
    descriptionVi: 'Tạo hình chữ thập ở mặt đối diện (mặt Vàng) bằng công thức F R U R\' U\' F\'.',
    descriptionEn: 'Form the yellow cross on the top face using F R U R\' U\' F\'.',
  },
  {
    stepNumber: 5,
    id: 'yellow-face',
    titleVi: 'Bước 5: Hoàn thiện mặt Vàng',
    titleEn: 'Step 5: Orient Yellow Face',
    descriptionVi: 'Xoay hướng 4 góc mặt Vàng bằng công thức Sune (R U R\' U R U2 R\').',
    descriptionEn: 'Orient all 4 yellow corners using Sune (R U R\' U R U2 R\').',
  },
  {
    stepNumber: 6,
    id: 'permute-corners',
    titleVi: 'Bước 6: Đổi vị trí góc tầng cuối',
    titleEn: 'Step 6: Permute Last Layer Corners',
    descriptionVi: 'Đưa 4 góc tầng cuối về đúng thứ tự màu cạnh nhau (tìm cặp mắt cùng màu).',
    descriptionEn: 'Position all 4 top-layer corners correctly relative to each other.',
  },
  {
    stepNumber: 7,
    id: 'permute-edges',
    titleVi: 'Bước 7: Hoàn thiện cạnh tầng cuối',
    titleEn: 'Step 7: Permute Last Layer Edges',
    descriptionVi: 'Hoán vị 3 viên cạnh cuối cùng bằng Ua / Ub Perm để hoàn thành khối Rubik.',
    descriptionEn: 'Cycle the final 3 edges with Ua / Ub Perm to solve the cube.',
  },
];

/**
 * Solve any valid CubeState using the 7-step Layer-by-Layer Beginner method.
 * Emits moves in the user's current coordinate orientation.
 */
export function solveLBL(state: CubeState, startColor: SolidColor = 'W'): LBLSolution {
  const validation = validateCube(state);
  if (!validation.valid) {
    throw new Error(validation.issues[0]?.title ?? 'Trạng thái khối Rubik không hợp lệ.');
  }

  if (isSolvedCube(state)) {
    return {
      moves: [],
      stages: STAGE_META.map((meta) => ({ ...meta, moves: [] })),
    };
  }

  const { canonicalToActual, canonicalState } = buildFrameMapping(state, startColor);
  const { stepMoves } = solveCanonicalLBL(canonicalState);

  const stages: LBLStage[] = STAGE_META.map((meta, idx) => {
    const rawActual = stepMoves[idx].map((m) => {
      const { face, modifier } = parseMove(m);
      return `${canonicalToActual[face]}${modifier}` as Move;
    });
    return {
      ...meta,
      moves: optimizeMoves(rawActual),
    };
  });

  const combined = optimizeMoves(stages.flatMap((s) => s.moves));
  return {
    moves: combined,
    stages,
  };
}
