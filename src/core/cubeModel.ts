export type FaceName = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';
export type StickerColor = 'W' | 'R' | 'G' | 'Y' | 'O' | 'B' | 'X';
export type SolidColor = Exclude<StickerColor, 'X'>;
export type MoveModifier = '' | "'" | '2';
export type Move = `${FaceName}${MoveModifier}`;
export type CubeState = StickerColor[]; // Always length 54 in order: U(0..8), R(9..17), F(18..26), D(27..35), L(36..44), B(45..53)

export const FACE_ORDER: readonly FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'] as const;

export const SOLID_COLORS: readonly SolidColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'] as const;

export const DEFAULT_FACE_COLOR: Record<FaceName, SolidColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

export const CENTER_INDICES: Record<FaceName, number> = {
  U: 4,
  R: 13,
  F: 22,
  D: 31,
  L: 40,
  B: 49,
};

export const COLOR_META: Record<
  StickerColor,
  { hex: string; borderHex: string; nameVi: string; nameEn: string; shortLabel: string }
> = {
  W: { hex: '#f8fafc', borderHex: '#cbd5e1', nameVi: 'Trắng', nameEn: 'White', shortLabel: 'W' },
  Y: { hex: '#facc15', borderHex: '#ca8a04', nameVi: 'Vàng', nameEn: 'Yellow', shortLabel: 'Y' },
  G: { hex: '#22c55e', borderHex: '#15803d', nameVi: 'Xanh lá', nameEn: 'Green', shortLabel: 'G' },
  B: { hex: '#3b82f6', borderHex: '#1d4ed8', nameVi: 'Xanh dương', nameEn: 'Blue', shortLabel: 'B' },
  R: { hex: '#ef4444', borderHex: '#b91c1c', nameVi: 'Đỏ', nameEn: 'Red', shortLabel: 'R' },
  O: { hex: '#f97316', borderHex: '#c2410c', nameVi: 'Cam', nameEn: 'Orange', shortLabel: 'O' },
  X: { hex: '#475569', borderHex: '#334155', nameVi: 'Trống', nameEn: 'Empty', shortLabel: '?' },
};

export const OPPOSITE_COLOR: Record<SolidColor, SolidColor> = {
  W: 'Y',
  Y: 'W',
  G: 'B',
  B: 'G',
  R: 'O',
  O: 'R',
};

export const OPPOSITE_FACE: Record<FaceName, FaceName> = {
  U: 'D',
  D: 'U',
  R: 'L',
  L: 'R',
  F: 'B',
  B: 'F',
};

export type Vec3 = readonly [number, number, number];

export const FACE_NORMALS: Record<FaceName, Vec3> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

export interface FaceletDescriptor {
  index: number;
  face: FaceName;
  localIndex: number; // 0..8
  row: number; // 0..2
  col: number; // 0..2
  pos: Vec3; // Cubie coordinate in {-1, 0, 1}^3
  normal: Vec3; // Outward unit normal
}

function getFaceletPos(face: FaceName, row: number, col: number): Vec3 {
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
}

export const FACELETS: readonly FaceletDescriptor[] = (() => {
  const list: FaceletDescriptor[] = [];
  FACE_ORDER.forEach((face, faceIdx) => {
    const normal = FACE_NORMALS[face];
    for (let localIndex = 0; localIndex < 9; localIndex++) {
      const row = Math.floor(localIndex / 3);
      const col = localIndex % 3;
      list.push({
        index: faceIdx * 9 + localIndex,
        face,
        localIndex,
        row,
        col,
        pos: getFaceletPos(face, row, col),
        normal,
      });
    }
  });
  return list;
})();

const POS_NORMAL_TO_INDEX = new Map<string, number>();
for (const f of FACELETS) {
  POS_NORMAL_TO_INDEX.set(`${f.pos.join(',')}|${f.normal.join(',')}`, f.index);
}

export function getFaceletIndexAt(pos: Vec3, normal: Vec3): number {
  const idx = POS_NORMAL_TO_INDEX.get(`${pos.join(',')}|${normal.join(',')}`);
  if (idx === undefined) {
    throw new Error(`Invalid facelet lookup: pos=${pos.join(',')} normal=${normal.join(',')}`);
  }
  return idx;
}

/**
 * Rotate an integer vector 90 degrees around unit axis (with standard right-hand rule).
 * dir = 1 means +90 deg (CCW looking down axis); dir = -1 means -90 deg (CW looking down axis).
 */
function rotate90Vec(v: Vec3, axis: Vec3, dir: 1 | -1): Vec3 {
  const [x, y, z] = v;
  const [ax, ay, az] = axis;
  // Rodrigues formula for sin = dir, cos = 0:
  // v' = axis * (axis . v) + dir * (axis x v)
  const dot = ax * x + ay * y + az * z;
  const cx = ay * z - az * y;
  const cy = az * x - ax * z;
  const cz = ax * y - ay * x;
  return [
    Math.round(ax * dot + dir * cx),
    Math.round(ay * dot + dir * cy),
    Math.round(az * dot + dir * cz),
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Precomputed 54-element destination map for each single clockwise face turn:
 * dest[i] is the new index of sticker originally at i.
 */
const CLOCKWISE_FACE_PERM: Record<FaceName, number[]> = (() => {
  const perms = {} as Record<FaceName, number[]>;
  for (const face of FACE_ORDER) {
    const axis = FACE_NORMALS[face];
    const perm = new Array<number>(54);
    for (let i = 0; i < 54; i++) {
      const f = FACELETS[i];
      if (dot(f.pos, axis) === 1) {
        // Clockwise looking at the face = -90 deg around outward normal
        const nextPos = rotate90Vec(f.pos, axis, -1);
        const nextNormal = rotate90Vec(f.normal, axis, -1);
        perm[i] = getFaceletIndexAt(nextPos, nextNormal);
      } else {
        perm[i] = i;
      }
    }
    perms[face] = perm;
  }
  return perms;
})();

function applyQuarterPerm(state: CubeState, perm: number[], times: number): CubeState {
  let current = state.slice();
  for (let t = 0; t < times; t++) {
    const next = new Array<StickerColor>(54);
    for (let i = 0; i < 54; i++) {
      next[perm[i]] = current[i];
    }
    current = next;
  }
  return current;
}

export function createSolvedCube(): CubeState {
  const state = new Array<StickerColor>(54);
  FACE_ORDER.forEach((face, faceIdx) => {
    const color = DEFAULT_FACE_COLOR[face];
    for (let i = 0; i < 9; i++) {
      state[faceIdx * 9 + i] = color;
    }
  });
  return state;
}

export function createBlankCube(lockCenters = true): CubeState {
  const state = new Array<StickerColor>(54).fill('X');
  if (lockCenters) {
    for (const face of FACE_ORDER) {
      state[CENTER_INDICES[face]] = DEFAULT_FACE_COLOR[face];
    }
  }
  return state;
}

export function cloneCube(state: CubeState): CubeState {
  return state.slice();
}

export function isSolvedCube(state: CubeState): boolean {
  for (let f = 0; f < 6; f++) {
    const offset = f * 9;
    const center = state[offset + 4];
    if (center === 'X') return false;
    for (let i = 0; i < 9; i++) {
      if (state[offset + i] !== center) return false;
    }
  }
  return true;
}

export function parseMove(move: Move): { face: FaceName; modifier: MoveModifier; quarterTurns: 1 | 2 | 3 } {
  const face = move[0] as FaceName;
  const modifier = (move.slice(1) as MoveModifier) || '';
  const quarterTurns: 1 | 2 | 3 = modifier === '2' ? 2 : modifier === "'" ? 3 : 1;
  return { face, modifier, quarterTurns };
}

export function invertMove(move: Move): Move {
  const { face, modifier } = parseMove(move);
  if (modifier === '2') return `${face}2`;
  if (modifier === "'") return face;
  return `${face}'`;
}

export function parseMoveSequence(alg: string): Move[] {
  const tokens = alg
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const moves: Move[] = [];
  for (const token of tokens) {
    if (!/^[URFDLB][2']?$/.test(token)) {
      throw new Error(`Invalid move token: "${token}"`);
    }
    moves.push(token as Move);
  }
  return moves;
}

export function applyMove(state: CubeState, move: Move): CubeState {
  const { face, quarterTurns } = parseMove(move);
  return applyQuarterPerm(state, CLOCKWISE_FACE_PERM[face], quarterTurns);
}

export function applyMoves(state: CubeState, moves: readonly Move[] | string): CubeState {
  const seq = typeof moves === 'string' ? parseMoveSequence(moves) : moves;
  let current = state.slice();
  for (const m of seq) {
    current = applyMove(current, m);
  }
  return current;
}

export const ALL_MOVES: readonly Move[] = [
  'U', "U'", 'U2',
  'R', "R'", 'R2',
  'F', "F'", 'F2',
  'D', "D'", 'D2',
  'L', "L'", 'L2',
  'B', "B'", 'B2',
] as const;

export function generateScramble(length = 20): Move[] {
  const moves: Move[] = [];
  const modifiers: MoveModifier[] = ['', "'", '2'];
  let prevFace: FaceName | null = null;
  let prevPrevFace: FaceName | null = null;

  for (let i = 0; i < length; i++) {
    const candidates = FACE_ORDER.filter((f) => {
      if (f === prevFace) return false;
      // Avoid redundant patterns like R L R'
      if (prevFace && prevPrevFace && OPPOSITE_FACE[prevFace] === prevPrevFace && f === prevPrevFace) {
        return false;
      }
      return true;
    });
    const face = candidates[Math.floor(Math.random() * candidates.length)];
    const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
    moves.push(`${face}${mod}` as Move);
    prevPrevFace = prevFace;
    prevFace = face;
  }
  return moves;
}

/**
 * Rotate the entire cube in space around X, Y, or Z axis (WCA x, y, z rotations).
 * Useful for converting between White-on-top and Yellow-on-top views.
 */
export function rotateWholeCube(state: CubeState, axisName: 'x' | 'y' | 'z', quarterTurns: 1 | 2 | 3 = 1): CubeState {
  const axis: Vec3 =
    axisName === 'x' ? [1, 0, 0] : axisName === 'y' ? [0, 1, 0] : [0, 0, 1];
  const perm = new Array<number>(54);
  for (let i = 0; i < 54; i++) {
    const f = FACELETS[i];
    // WCA x follows R (-90 around +X), y follows U (-90 around +Y), z follows F (-90 around +Z)
    const nextPos = rotate90Vec(f.pos, axis, -1);
    const nextNormal = rotate90Vec(f.normal, axis, -1);
    perm[i] = getFaceletIndexAt(nextPos, nextNormal);
  }
  return applyQuarterPerm(state, perm, quarterTurns);
}

/**
 * Convert a 54-cell color state into Kociemba's 54-char facelet string (U,R,F,D,L,B)
 * mapped by the cube's actual 6 center colors.
 */
export function toKociembaString(state: CubeState): string {
  const colorToFace = new Map<StickerColor, FaceName>();
  for (const face of FACE_ORDER) {
    const c = state[CENTER_INDICES[face]];
    if (c === 'X') {
      throw new Error(`Missing center color on face ${face}`);
    }
    if (colorToFace.has(c)) {
      throw new Error(`Duplicate center color ${c}`);
    }
    colorToFace.set(c, face);
  }

  let result = '';
  for (let i = 0; i < 54; i++) {
    const faceChar = colorToFace.get(state[i]);
    if (!faceChar) {
      throw new Error(`Facelet ${i} has color ${state[i]} which is not a valid center color`);
    }
    result += faceChar;
  }
  return result;
}

export function isCenterIndex(index: number): boolean {
  return index % 9 === 4;
}

export function getColorCounts(state: CubeState): Record<StickerColor, number> {
  const counts: Record<StickerColor, number> = {
    W: 0,
    Y: 0,
    G: 0,
    B: 0,
    R: 0,
    O: 0,
    X: 0,
  };
  for (const c of state) {
    counts[c]++;
  }
  return counts;
}

/**
 * Describes all 27 cubies in {-1, 0, 1}^3 with the facelet indices on each visible face.
 */
export interface CubieDescriptor {
  id: string;
  pos: Vec3;
  faces: Partial<Record<FaceName, number>>;
}

export const CUBIES: readonly CubieDescriptor[] = (() => {
  const list: CubieDescriptor[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const faces: Partial<Record<FaceName, number>> = {};
        if (y === 1) faces.U = getFaceletIndexAt([x, y, z], FACE_NORMALS.U);
        if (y === -1) faces.D = getFaceletIndexAt([x, y, z], FACE_NORMALS.D);
        if (x === 1) faces.R = getFaceletIndexAt([x, y, z], FACE_NORMALS.R);
        if (x === -1) faces.L = getFaceletIndexAt([x, y, z], FACE_NORMALS.L);
        if (z === 1) faces.F = getFaceletIndexAt([x, y, z], FACE_NORMALS.F);
        if (z === -1) faces.B = getFaceletIndexAt([x, y, z], FACE_NORMALS.B);
        list.push({
          id: `${x},${y},${z}`,
          pos: [x, y, z],
          faces,
        });
      }
    }
  }
  return list;
})();

/**
 * Physical corner and edge definitions for validation and solver logic.
 * Each corner lists 3 facelet indices in order: [U/D facelet, clockwise-next, clockwise-next]
 * when looking at the corner from outside the cube.
 */
export const CORNER_FACELETS: readonly (readonly [number, number, number])[] = [
  [8, 9, 20],   // URF: U8, R0, F2
  [6, 18, 38],  // UFL: U6, F0, L2
  [0, 36, 47],  // ULB: U0, L0, B2
  [2, 45, 11],  // UBR: U2, B0, R2
  [29, 26, 15], // DFR: D2, F8, R6
  [27, 44, 24], // DLF: D0, L8, F6
  [33, 53, 42], // DBL: D6, B8, L6
  [35, 17, 51], // DRB: D8, R8, B6
] as const;

/**
 * Each edge lists 2 facelet indices: [primary, secondary] matching Kociemba orientation.
 * Primary is U/D for U/D-layer edges, and F/B for middle-layer edges.
 */
export const EDGE_FACELETS: readonly (readonly [number, number])[] = [
  [5, 10],  // UR: U5, R1
  [7, 19],  // UF: U7, F1
  [3, 37],  // UL: U3, L1
  [1, 46],  // UB: U1, B1
  [32, 16], // DR: D5, R7
  [28, 25], // DF: D1, F7
  [30, 43], // DL: D3, L7
  [34, 52], // DB: D7, B7
  [23, 12], // FR: F5, R3
  [21, 41], // FL: F3, L5
  [48, 14], // BR: B3, R5
  [50, 39], // BL: B5, L3
] as const;

export function getMoveDescription(move: Move, lang: 'vi' | 'en' = 'vi'): string {
  const { face, modifier } = parseMove(move);
  if (lang === 'en') {
    const faceNamesEn: Record<FaceName, string> = {
      U: 'Up face (U)',
      D: 'Down face (D)',
      R: 'Right face (R)',
      L: 'Left face (L)',
      F: 'Front face (F)',
      B: 'Back face (B)',
    };
    if (modifier === '2') return `Rotate ${faceNamesEn[face]} 180°`;
    if (modifier === "'") return `Rotate ${faceNamesEn[face]} 90° counter-clockwise`;
    return `Rotate ${faceNamesEn[face]} 90° clockwise`;
  }

  const faceNamesVi: Record<FaceName, string> = {
    U: 'Mặt Trên (U)',
    D: 'Mặt Dưới (D)',
    R: 'Mặt Phải (R)',
    L: 'Mặt Trái (L)',
    F: 'Mặt Trước (F)',
    B: 'Mặt Sau (B)',
  };
  if (modifier === '2') {
    return `Xoay ${faceNamesVi[face]} 180°`;
  }
  if (modifier === "'") {
    return `Xoay ${faceNamesVi[face]} ngược chiều kim đồng hồ 90°`;
  }
  return `Xoay ${faceNamesVi[face]} cùng chiều kim đồng hồ 90°`;
}

export function getMoveDescriptionVi(move: Move): string {
  return getMoveDescription(move, 'vi');
}
