import {
  CubeState,
  FaceName,
  Move,
  StickerColor,
  applyMoves,
  invertMove,
  parseMoveSequence,
} from './cubeModel';
import { createLearningSolvedCube } from './learningLessons';

export type LastLayerKind = 'f2l' | 'oll' | 'pll';

export type F2lCategory =
  | 'basic'
  | 'whiteUp'
  | 'separated'
  | 'connected'
  | 'cornerInSlot'
  | 'edgeInSlot'
  | 'bothInSlot';

export interface F2lCategoryMeta {
  id: F2lCategory;
  labelVi: string;
  labelEn: string;
}

export const F2L_CATEGORIES: readonly F2lCategoryMeta[] = [
  { id: 'basic', labelVi: 'Cơ bản (4)', labelEn: 'Basic Inserts (4)' },
  { id: 'whiteUp', labelVi: 'Trắng hướng Lên (8)', labelEn: 'White Up (8)' },
  { id: 'separated', labelVi: 'Tách rời trên U (6)', labelEn: 'Separated in U (6)' },
  { id: 'connected', labelVi: 'Dính sai trên U (6)', labelEn: 'Connected Wrong (6)' },
  { id: 'cornerInSlot', labelVi: 'Góc ở Slot FR (6)', labelEn: 'Corner in Slot (6)' },
  { id: 'edgeInSlot', labelVi: 'Cạnh ở Slot FR (6)', labelEn: 'Edge in Slot (6)' },
  { id: 'bothInSlot', labelVi: 'Cả 2 trong Slot (5)', labelEn: 'Both in Slot (5)' },
];

export type OllCategory =
  | 'ocll'
  | 'dot'
  | 'line'
  | 't'
  | 'p'
  | 'c'
  | 'w'
  | 'l'
  | 'square'
  | 'fish'
  | 'knight'
  | 'lightning'
  | 'awkward'
  | 'edges';

export type PllCategory = 'edges' | 'adj' | 'diag' | 'g';

export interface OllCategoryMeta {
  id: OllCategory;
  labelVi: string;
  labelEn: string;
}

export interface PllCategoryMeta {
  id: PllCategory;
  labelVi: string;
  labelEn: string;
}

export const OLL_CATEGORIES: readonly OllCategoryMeta[] = [
  { id: 'ocll', labelVi: 'Chữ thập (OCLL)', labelEn: 'All Edges (OCLL)' },
  { id: 'dot', labelVi: 'Chấm đơn (Dot)', labelEn: 'Dot Cases' },
  { id: 'line', labelVi: 'Đường thẳng (Line)', labelEn: 'Line Shapes' },
  { id: 't', labelVi: 'Chữ T', labelEn: 'T-Shapes' },
  { id: 'p', labelVi: 'Chữ P', labelEn: 'P-Shapes' },
  { id: 'c', labelVi: 'Chữ C', labelEn: 'C-Shapes' },
  { id: 'w', labelVi: 'Chữ W', labelEn: 'W-Shapes' },
  { id: 'l', labelVi: 'Chữ L nhỏ', labelEn: 'Small L' },
  { id: 'square', labelVi: 'Hình vuông', labelEn: 'Square Shapes' },
  { id: 'fish', labelVi: 'Hình con cá', labelEn: 'Fish Shapes' },
  { id: 'knight', labelVi: 'Quân mã', labelEn: 'Knight Move' },
  { id: 'lightning', labelVi: 'Tia sét', labelEn: 'Lightning' },
  { id: 'awkward', labelVi: 'Khó (Awkward)', labelEn: 'Awkward Shapes' },
  { id: 'edges', labelVi: 'Chỉ lật cạnh', labelEn: 'Corners Oriented' },
];

export const PLL_CATEGORIES: readonly PllCategoryMeta[] = [
  { id: 'edges', labelVi: 'Hoán vị cạnh (4)', labelEn: 'Edges Only (4)' },
  { id: 'adj', labelVi: 'Đổi góc kề (8)', labelEn: 'Adjacent Corners (8)' },
  { id: 'diag', labelVi: 'Đổi góc chéo (5)', labelEn: 'Diagonal Corners (5)' },
  { id: 'g', labelVi: 'Nhóm G-Perm (4)', labelEn: 'G-Perms (4)' },
];

export interface F2lCase {
  id: string;
  number: number;
  code: string;
  nameVi: string;
  nameEn: string;
  category: F2lCategory;
  isTwoLook?: boolean;
  /** Playable pure [URFDLB] algorithm solving FR slot cleanly */
  mainAlg: string;
  triggers: string;
  speedAlg?: string;
  altAlgs?: readonly string[];
  recognitionVi: string;
  recognitionEn: string;
  fingertrickVi: string;
  fingertrickEn: string;
}

export interface OllCase {
  id: string;
  number: number;
  code: string;
  nameVi: string;
  nameEn: string;
  category: OllCategory;
  isTwoLook?: boolean;
  /** Playable pure [URFDLB] algorithm executed step-by-step on the 3D cube */
  mainAlg: string;
  /** Trigger-grouped display string for fast memorization */
  triggers: string;
  /** Optional speedcube notation with wide/slice/rotations (r/f/M/x) */
  speedAlg?: string;
  altAlgs?: readonly string[];
  recognitionVi: string;
  recognitionEn: string;
  fingertrickVi: string;
  fingertrickEn: string;
}

export interface PllCase {
  id: string;
  code: string;
  nameVi: string;
  nameEn: string;
  category: PllCategory;
  isTwoLook?: boolean;
  probability: string;
  /** Playable pure [URFDLB] algorithm executed step-by-step on the 3D cube */
  mainAlg: string;
  triggers: string;
  speedAlg?: string;
  altAlgs?: readonly string[];
  recognitionVi: string;
  recognitionEn: string;
  fingertrickVi: string;
  fingertrickEn: string;
}

export interface F2lDiagramData {
  /** Top U(0..8), Front F(18..26), Right R(9..17) sticker colors after setupMoves */
  u: StickerColor[];
  f: StickerColor[];
  r: StickerColor[];
}

export interface OllDiagramData {
  uMask: boolean[];
  topRowB: boolean[];
  topRowR: boolean[];
  topRowF: boolean[];
  topRowL: boolean[];
}

export interface PllSwapArrow {
  from: number;
  to: number;
  kind: 'corner' | 'edge';
  bidirectional: boolean;
}

export interface PllDiagramData {
  sideB: StickerColor[];
  sideR: StickerColor[];
  sideF: StickerColor[];
  sideL: StickerColor[];
  arrows: PllSwapArrow[];
}

/**
 * Expands a WCA/speedcube algorithm containing wide turns (r, l, u, d, f, b, Rw...),
 * slice turns (M, E, S), and whole-cube rotations (x, y, z) into pure [U, R, F, D, L, B] moves
 * (preserving the physical centers when the net cube rotation at the end is identity).
 */
export function expandWideAlgToURFDLB(alg: string): string {
  const frame: Record<FaceName, FaceName> = {
    U: 'U',
    R: 'R',
    F: 'F',
    D: 'D',
    L: 'L',
    B: 'B',
  };

  const rotateFrameOnce = (axis: 'x' | 'y' | 'z') => {
    const f = { ...frame };
    if (axis === 'x') {
      // x follows R: F -> U -> B -> D -> F
      frame.U = f.F;
      frame.B = f.U;
      frame.D = f.B;
      frame.F = f.D;
    } else if (axis === 'y') {
      // y follows U: F -> L -> B -> R -> F
      frame.L = f.F;
      frame.B = f.L;
      frame.R = f.B;
      frame.F = f.R;
    } else {
      // z follows F: U -> R -> D -> L -> U
      frame.R = f.U;
      frame.D = f.R;
      frame.L = f.D;
      frame.U = f.L;
    }
  };

  const applyRot = (axis: 'x' | 'y' | 'z', turns: 1 | 2 | 3) => {
    for (let i = 0; i < turns; i++) rotateFrameOnce(axis);
  };

  const out: Move[] = [];
  const pushOuter = (virtualFace: FaceName, turns: 1 | 2 | 3) => {
    const phys = frame[virtualFace];
    const mod = turns === 1 ? '' : turns === 2 ? '2' : "'";
    out.push(`${phys}${mod}` as Move);
  };

  const invTurns = (t: 1 | 2 | 3): 1 | 2 | 3 => (t === 1 ? 3 : t === 3 ? 1 : 2);

  const tokens = alg
    .replace(/[()[\]]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  for (const raw of tokens) {
    const m = /^([URFDLBMESxyzurfdlb]|Rw|Lw|Uw|Dw|Fw|Bw)([2']?)$/.exec(raw);
    if (!m) throw new Error(`Unsupported token in alg "${alg}": "${raw}"`);
    const base = m[1];
    const mod = m[2];
    const turns: 1 | 2 | 3 = mod === '2' ? 2 : mod === "'" ? 3 : 1;

    switch (base) {
      case 'U':
      case 'R':
      case 'F':
      case 'D':
      case 'L':
      case 'B':
        pushOuter(base, turns);
        break;
      case 'x':
        applyRot('x', turns);
        break;
      case 'y':
        applyRot('y', turns);
        break;
      case 'z':
        applyRot('z', turns);
        break;
      case 'r':
      case 'Rw':
        pushOuter('L', turns);
        applyRot('x', turns);
        break;
      case 'l':
      case 'Lw':
        pushOuter('R', turns);
        applyRot('x', invTurns(turns));
        break;
      case 'u':
      case 'Uw':
        pushOuter('D', turns);
        applyRot('y', turns);
        break;
      case 'd':
      case 'Dw':
        pushOuter('U', turns);
        applyRot('y', invTurns(turns));
        break;
      case 'f':
      case 'Fw':
        pushOuter('B', turns);
        applyRot('z', turns);
        break;
      case 'b':
      case 'Bw':
        pushOuter('F', turns);
        applyRot('z', invTurns(turns));
        break;
      case 'M':
        // M follows L direction = R L' x'
        pushOuter('R', turns);
        pushOuter('L', invTurns(turns));
        applyRot('x', invTurns(turns));
        break;
      case 'E':
        // E follows D direction = U D' y'
        pushOuter('U', turns);
        pushOuter('D', invTurns(turns));
        applyRot('y', invTurns(turns));
        break;
      case 'S':
        // S follows F direction = F' B z
        pushOuter('F', invTurns(turns));
        pushOuter('B', turns);
        applyRot('z', turns);
        break;
    }
  }

  return out.join(' ');
}

export function getInverseSetupMoves(alg: string): Move[] {
  const moves = parseMoveSequence(alg);
  return moves.slice().reverse().map(invertMove);
}

export function computeF2lDiagram(alg: string): F2lDiagramData {
  const setup = getInverseSetupMoves(alg);
  const state = applyMoves(createLearningSolvedCube(), setup);
  return {
    u: state.slice(0, 9),
    f: state.slice(18, 27),
    r: state.slice(9, 18),
  };
}

export function computeOllDiagram(alg: string): OllDiagramData {
  const setup = getInverseSetupMoves(alg);
  const state = applyMoves(createLearningSolvedCube(), setup);
  const isY = (idx: number) => state[idx] === 'Y';
  return {
    uMask: Array.from({ length: 9 }, (_, i) => isY(i)),
    topRowB: [isY(47), isY(46), isY(45)],
    topRowR: [isY(11), isY(10), isY(9)],
    topRowF: [isY(18), isY(19), isY(20)],
    topRowL: [isY(36), isY(37), isY(38)],
  };
}

export function computePllDiagram(alg: string): PllDiagramData {
  const solved = createLearningSolvedCube();
  const setup = getInverseSetupMoves(alg);
  const state = applyMoves(solved, setup);

  const cornerSlots: { uIdx: number; sideA: number; sideB: number }[] = [
    { uIdx: 0, sideA: 36, sideB: 47 },
    { uIdx: 2, sideA: 45, sideB: 11 },
    { uIdx: 8, sideA: 9, sideB: 20 },
    { uIdx: 6, sideA: 18, sideB: 38 },
  ];
  const edgeSlots: { uIdx: number; sideIdx: number }[] = [
    { uIdx: 1, sideIdx: 46 },
    { uIdx: 5, sideIdx: 10 },
    { uIdx: 7, sideIdx: 19 },
    { uIdx: 3, sideIdx: 37 },
  ];

  const arrows: PllSwapArrow[] = [];

  const cornerTargetOf = (s: CubeState, slotIdx: number): number => {
    const { sideA, sideB } = cornerSlots[slotIdx];
    const pairKey = [s[sideA], s[sideB]].sort().join('');
    return cornerSlots.findIndex(
      (target) => [solved[target.sideA], solved[target.sideB]].sort().join('') === pairKey,
    );
  };

  const edgeTargetOf = (s: CubeState, slotIdx: number): number => {
    const col = s[edgeSlots[slotIdx].sideIdx];
    return edgeSlots.findIndex((target) => solved[target.sideIdx] === col);
  };

  const seenCornerPairs = new Set<string>();
  for (let i = 0; i < cornerSlots.length; i++) {
    const dest = cornerTargetOf(state, i);
    if (dest < 0 || dest === i) continue;
    const rev = cornerTargetOf(state, dest);
    const bidirectional = rev === i;
    const key = bidirectional ? [Math.min(i, dest), Math.max(i, dest)].join('-') : `${i}->${dest}`;
    if (seenCornerPairs.has(key)) continue;
    seenCornerPairs.add(key);
    arrows.push({
      from: cornerSlots[i].uIdx,
      to: cornerSlots[dest].uIdx,
      kind: 'corner',
      bidirectional,
    });
  }

  const seenEdgePairs = new Set<string>();
  for (let i = 0; i < edgeSlots.length; i++) {
    const dest = edgeTargetOf(state, i);
    if (dest < 0 || dest === i) continue;
    const rev = edgeTargetOf(state, dest);
    const bidirectional = rev === i;
    const key = bidirectional ? [Math.min(i, dest), Math.max(i, dest)].join('-') : `${i}->${dest}`;
    if (seenEdgePairs.has(key)) continue;
    seenEdgePairs.add(key);
    arrows.push({
      from: edgeSlots[i].uIdx,
      to: edgeSlots[dest].uIdx,
      kind: 'edge',
      bidirectional,
    });
  }

  return {
    sideB: [state[47], state[46], state[45]],
    sideR: [state[11], state[10], state[9]],
    sideF: [state[18], state[19], state[20]],
    sideL: [state[36], state[37], state[38]],
    arrows,
  };
}

// ============================================================================
// ALL 41 STANDARD F2L CASES (Targeting Front-Right FR Slot cleanly)
// ============================================================================
export const F2L_CASES: readonly F2lCase[] = [
  // --- 1. BASIC INSERTS (4) ---
  {
    id: 'f2l-1',
    number: 1,
    code: 'F2L 1',
    nameVi: 'Ghép cơ bản Phải (Sexy chuẩn)',
    nameEn: 'Basic Right Insert',
    category: 'basic',
    isTwoLook: true,
    mainAlg: "U R U' R'",
    triggers: "U R U' R'",
    recognitionVi: 'Góc Trắng hướng Phải (R) tại UFR, cạnh xanh-cam nằm ở UL với màu mặt trên KHÁC góc.',
    recognitionEn: 'White faces Right at UFR, edge at UL with different top colors.',
    fingertrickVi: '4 bước căn bản nhất: U đẩy ngón trỏ phải rồi R U′ R′.',
    fingertrickEn: 'Most fundamental 4-move insert: U R U′ R′.',
  },
  {
    id: 'f2l-2',
    number: 2,
    code: 'F2L 2',
    nameVi: 'Ghép cơ bản Trước (Lefty F)',
    nameEn: 'Basic Front Insert',
    category: 'basic',
    isTwoLook: true,
    mainAlg: "U' F' U F",
    triggers: "U' F' U F",
    speedAlg: "y' U' R' U R",
    recognitionVi: 'Góc Trắng hướng Trước (F) tại UFR, cạnh nằm ở UB với màu mặt trên KHÁC góc.',
    recognitionEn: 'White faces Front at UFR, edge at UB with different top colors.',
    fingertrickVi: 'Dùng F′ ngón trỏ trái kéo xuống hoặc xoay y′ nhẹ để chạy U′ R′ U R.',
    fingertrickEn: 'Use left index for F′ or rotate y′ to run U′ R′ U R.',
  },
  {
    id: 'f2l-3',
    number: 3,
    code: 'F2L 3',
    nameVi: 'Cặp ghép sẵn hướng Trước',
    nameEn: 'Paired Edge-Corner Front',
    category: 'basic',
    isTwoLook: true,
    mainAlg: "F' U' F",
    triggers: "F' U' F",
    speedAlg: "y' R' U' R",
    recognitionVi: 'Góc và cạnh đã dính đúng màu thành cặp F2L sẵn, đưa vào khe FR bằng 3 bước.',
    recognitionEn: 'Matched pair at UFR+UR ready to insert with 3-move F′ U′ F.',
    fingertrickVi: 'Ngón cái/trỏ kéo F′ U′ F hoặc xoay y′ chạy R′ U′ R.',
    fingertrickEn: 'Direct F′ U′ F insert or y′ R′ U′ R.',
  },
  {
    id: 'f2l-4',
    number: 4,
    code: 'F2L 4',
    nameVi: 'Cặp ghép sẵn hướng Phải',
    nameEn: 'Paired Edge-Corner Right',
    category: 'basic',
    isTwoLook: true,
    mainAlg: "R U R'",
    triggers: "R U R'",
    recognitionVi: 'Cặp góc-cạnh đã ghép đúng sẵn ở UFR+UF, Trắng hướng Phải.',
    recognitionEn: 'Pre-paired corner+edge at UFR+UF, White facing Right.',
    fingertrickVi: '3 bước thần tốc R U R′ không cần đổi tay.',
    fingertrickEn: 'Instant 3-move R U R′ insert.',
  },

  // --- 2. CORNER WHITE UP (8) ---
  {
    id: 'f2l-5',
    number: 5,
    code: 'F2L 5',
    nameVi: 'Trắng hướng Lên + Cạnh ở UF',
    nameEn: 'White Up + Edge at UF',
    category: 'whiteUp',
    mainAlg: "R U2 R' U' R U R'",
    triggers: "(R U2 R') U' (R U R')",
    recognitionVi: 'Mặt Trắng của góc ngửa lên U (tại UFR); cạnh ở UL/UF có màu bên khớp tâm F.',
    recognitionEn: 'Corner White faces Up; edge side color matches F center.',
    fingertrickVi: 'Đưa cạnh khớp tâm, mở R U2 R′ để ghép cặp rồi U′ R U R′!',
    fingertrickEn: 'R U2 R′ pairs corner & edge cleanly, then U′ R U R′.',
  },
  {
    id: 'f2l-6',
    number: 6,
    code: 'F2L 6',
    nameVi: 'Trắng hướng Lên + Cạnh ở UR',
    nameEn: 'White Up + Edge at UR',
    category: 'whiteUp',
    mainAlg: "F' U2 F U F' U' F",
    triggers: "(F' U2 F) U (F' U' F)",
    speedAlg: "y' R' U2 R U R' U' R",
    recognitionVi: 'Đối xứng F2L 5: mặt Trắng ngửa lên U, màu bên cạnh khớp tâm Phải (R).',
    recognitionEn: 'Mirror of F2L 5: White Up, edge matches Right center.',
    fingertrickVi: 'F′ U2 F ghép cặp rồi U F′ U′ F (hoặc y′ dùng R-U).',
    fingertrickEn: 'F′ U2 F U F′ U′ F (or y′ R′ U2 R U R′ U′ R).',
  },
  {
    id: 'f2l-7',
    number: 7,
    code: 'F2L 7',
    nameVi: 'Trắng Lên + Cạnh ở UB (lật cùng R)',
    nameEn: 'White Up + Edge Back (R-Match)',
    category: 'whiteUp',
    mainAlg: "U R U2 R' U R U' R'",
    triggers: "U (R U2 R') U (R U' R')",
    recognitionVi: 'Trắng ngửa lên U; cạnh ở vị trí sau-trái/sau với màu cạnh khớp tâm Phải.',
    recognitionEn: 'White Up + edge in back matching Right side.',
    fingertrickVi: 'Thuần 2-gen R-U: giấu góc bằng U R U2 R′ rồi chèn.',
    fingertrickEn: 'Pure 2-gen R-U: U R U2 R′ U R U′ R′.',
  },
  {
    id: 'f2l-8',
    number: 8,
    code: 'F2L 8',
    nameVi: 'Trắng Lên + Cạnh ở UL (lật cùng F)',
    nameEn: 'White Up + Edge Left (F-Match)',
    category: 'whiteUp',
    mainAlg: "U' F' U2 F U' F' U F",
    triggers: "U' (F' U2 F) U' (F' U F)",
    speedAlg: "y' U' R' U2 R U' R' U R",
    recognitionVi: 'Đối xứng F2L 7: Trắng ngửa lên U, cạnh khớp mặt Trước ở góc xa.',
    recognitionEn: 'Mirror of F2L 7: White Up + edge matching Front side.',
    fingertrickVi: 'U′ F′ U2 F U′ F′ U F hoặc y′ chạy 2-gen R-U.',
    fingertrickEn: 'U′ F′ U2 F U′ F′ U F or rotate y′ for 2-gen.',
  },
  {
    id: 'f2l-9',
    number: 9,
    code: 'F2L 9',
    nameVi: 'Trắng Lên + Cạnh kề dính sai mặt F',
    nameEn: 'White Up + Connected Wrong F',
    category: 'whiteUp',
    mainAlg: "U2 R U R' U R U' R'",
    triggers: "U2 (R U R' U) (R U' R')",
    recognitionVi: 'Trắng ngửa lên U, góc và cạnh dính thành cặp ở UF-UFR nhưng lệch màu.',
    recognitionEn: 'White Up, corner+edge joined wrongly on Front.',
    fingertrickVi: 'U2 + R U R′ U R U′ R′ toàn bộ 2-gen cực nhanh.',
    fingertrickEn: 'Pure R-U: U2 R U R′ U R U′ R′.',
  },
  {
    id: 'f2l-10',
    number: 10,
    code: 'F2L 10',
    nameVi: 'Trắng Lên + Cạnh kề dính sai mặt R',
    nameEn: 'White Up + Connected Wrong R',
    category: 'whiteUp',
    mainAlg: "U2 F' U' F U' F' U F",
    triggers: "U2 (F' U' F U') (F' U F)",
    speedAlg: "y' U2 R' U' R U' R' U R",
    recognitionVi: 'Trắng ngửa lên U, góc và cạnh dính sai màu ở bên Phải (UR-UFR).',
    recognitionEn: 'White Up, corner+edge joined wrongly on Right.',
    fingertrickVi: 'U2 + F′ U′ F U′ F′ U F (hoặc y′ 2-gen).',
    fingertrickEn: 'Mirror of F2L 9: U2 F′ U′ F U′ F′ U F.',
  },
  {
    id: 'f2l-11',
    number: 11,
    code: 'F2L 11',
    nameVi: 'Trắng Lên + Cạnh đối UR (khớp R ngược)',
    nameEn: 'White Up + Opposite Flip (R)',
    category: 'whiteUp',
    mainAlg: "R U R' U2 R U R' U' R U R'",
    triggers: "(R U R') U2 (R U R' U') (R U R')",
    recognitionVi: 'Trắng ngửa lên U, cạnh đứng kề sai hướng khiến 1 lần R U2 chưa ghép được.',
    recognitionEn: 'White Up with adjacent edge flipped relative to U2 pairing.',
    fingertrickVi: 'Đưa xuống bằng R U R′, quay U2 rồi Sexy + chèn R U R′.',
    fingertrickEn: 'R U R′ U2 (R U R′ U′) R U R′ — pure 2-gen.',
  },
  {
    id: 'f2l-12',
    number: 12,
    code: 'F2L 12',
    nameVi: 'Trắng Lên + Cạnh đối UF (khớp F ngược)',
    nameEn: 'White Up + Opposite Flip (F)',
    category: 'whiteUp',
    mainAlg: "F' U' F U2 F' U' F U F' U' F",
    triggers: "(F' U' F) U2 (F' U' F U) (F' U' F)",
    recognitionVi: 'Đối xứng gương của F2L 11 về mặt Trước.',
    recognitionEn: 'Mirror of F2L 11 on Front face.',
    fingertrickVi: 'F′ U′ F U2 (F′ U′ F U) F′ U′ F.',
    fingertrickEn: 'Symmetric Front-face mirror of F2L 11.',
  },

  // --- 3. SEPARATED IN U LAYER (6) ---
  {
    id: 'f2l-13',
    number: 13,
    code: 'F2L 13',
    nameVi: 'Cùng màu trên U + Trắng Phải (Edge UB)',
    nameEn: 'Same Top + White R (Edge UB)',
    category: 'separated',
    isTwoLook: true,
    mainAlg: "U' R U R' U2 R U' R'",
    triggers: "(U' R U R') U2 (R U' R')",
    recognitionVi: 'Góc Trắng hướng Phải, góc & cạnh CÓ CÙNG MÀU trên mặt U.',
    recognitionEn: 'White faces Right; corner and edge share same top color.',
    fingertrickVi: 'Giấu góc bằng U′ R U R′ (tạo cặp), U2 rồi R U′ R′ — 100% 2-gen!',
    fingertrickEn: 'Hide corner (U′ R U R′) to pair, U2, then insert R U′ R′.',
  },
  {
    id: 'f2l-14',
    number: 14,
    code: 'F2L 14',
    nameVi: 'Cùng màu trên U + Trắng Trước (Edge UL)',
    nameEn: 'Same Top + White F (Edge UL)',
    category: 'separated',
    isTwoLook: true,
    mainAlg: "U F' U' F U2 F' U F",
    triggers: "(U F' U' F) U2 (F' U F)",
    speedAlg: "y' U R' U' R U2 R' U R",
    recognitionVi: 'Đối xứng F2L 13: Trắng hướng Trước, góc & cạnh cùng màu trên U.',
    recognitionEn: 'Mirror of F2L 13: White Front, same top color.',
    fingertrickVi: 'U F′ U′ F rồi U2 F′ U F (hoặc y′ U R′ U′ R U2 R′ U R).',
    fingertrickEn: 'Mirror of F2L 13.',
  },
  {
    id: 'f2l-15',
    number: 15,
    code: 'F2L 15',
    nameVi: 'Cùng màu U + Góc/Cạnh chéo xa (Trắng Phải)',
    nameEn: 'Same Top + Far Edge (White R)',
    category: 'separated',
    mainAlg: "U' R U2 R' U2 R U' R'",
    triggers: "(U' R U2 R') U2 (R U' R')",
    recognitionVi: 'Góc Trắng Phải, cạnh nằm xa ở UF cùng màu mặt trên.',
    recognitionEn: 'White Right + same-top edge at opposite corner side.',
    fingertrickVi: 'Hai nhịp U2 cực trơn bằng R-U: U′ R U2 R′ U2 R U′ R′.',
    fingertrickEn: 'Pure R-U double-U2 rhythm.',
  },
  {
    id: 'f2l-16',
    number: 16,
    code: 'F2L 16',
    nameVi: 'Cùng màu U + Góc/Cạnh chéo xa (Trắng Trước)',
    nameEn: 'Same Top + Far Edge (White F)',
    category: 'separated',
    mainAlg: "U F' U2 F U2 F' U F",
    triggers: "(U F' U2 F) U2 (F' U F)",
    speedAlg: "y' U R' U2 R U2 R' U R",
    recognitionVi: 'Đối xứng gương của F2L 15 với Trắng hướng Trước.',
    recognitionEn: 'Mirror of F2L 15 with White facing Front.',
    fingertrickVi: 'U F′ U2 F U2 F′ U F hoặc y′ chạy bằng tay phải.',
    fingertrickEn: 'Mirror of F2L 15.',
  },
  {
    id: 'f2l-17',
    number: 17,
    code: 'F2L 17',
    nameVi: 'Khác màu U + Cạnh kề ngược (Edge UB)',
    nameEn: 'Diff Top + Edge Back (White R)',
    category: 'separated',
    mainAlg: "U' R U R' U R U R'",
    triggers: "(U' R U R') U (R U R')",
    recognitionVi: 'Trắng hướng Phải, góc & cạnh khác màu mặt U (nhưng góc ở gần).',
    recognitionEn: 'White Right, different top color, edge in Back.',
    fingertrickVi: 'Cực ngắn 8 bước 2-gen R-U: U′ R U R′ U R U R′!',
    fingertrickEn: 'Super fast 8-move 2-gen R-U.',
  },
  {
    id: 'f2l-18',
    number: 18,
    code: 'F2L 18',
    nameVi: 'Khác màu U + Cạnh kề ngược (Edge UL)',
    nameEn: 'Diff Top + Edge Left (White F)',
    category: 'separated',
    mainAlg: "U F' U' F U' F' U' F",
    triggers: "(U F' U' F) U' (F' U' F)",
    speedAlg: "y' U R' U' R U' R' U' R",
    recognitionVi: 'Đối xứng gương F2L 17: Trắng hướng Trước.',
    recognitionEn: 'Mirror of F2L 17 with White facing Front.',
    fingertrickVi: 'U F′ U′ F U′ F′ U′ F.',
    fingertrickEn: 'Mirror of F2L 17.',
  },

  // --- 4. CONNECTED WRONG / SPLIT PAIRS IN U (6) ---
  {
    id: 'f2l-19',
    number: 19,
    code: 'F2L 19',
    nameVi: 'Dính sai cạnh UF (Trắng Phải)',
    nameEn: 'Connected Wrong at UF (White R)',
    category: 'connected',
    mainAlg: "R U' R' U2 F' U' F",
    triggers: "(R U' R') U2 (F' U' F)",
    recognitionVi: 'Góc (Trắng Phải) và cạnh dính kề sai ở mặt Trước nhưng khác màu trên U.',
    recognitionEn: 'Corner (White R) & edge connected wrongly at UFR-UF.',
    fingertrickVi: '7 bước cực nhanh không cần đổi grip: R U′ R′ U2 F′ U′ F!',
    fingertrickEn: 'Fast 7-move sledge-free solution: R U′ R′ U2 F′ U′ F.',
  },
  {
    id: 'f2l-20',
    number: 20,
    code: 'F2L 20',
    nameVi: 'Dính sai cạnh UR (Trắng Trước)',
    nameEn: 'Connected Wrong at UR (White F)',
    category: 'connected',
    mainAlg: "F' U F U2 R U R'",
    triggers: "(F' U F) U2 (R U R')",
    recognitionVi: 'Góc (Trắng Trước) và cạnh dính sai kề ở UR-UFR.',
    recognitionEn: 'Corner (White F) & edge connected wrongly at UFR-UR.',
    fingertrickVi: '7 bước đối xứng F2L 19: F′ U F U2 R U R′!',
    fingertrickEn: 'Mirror of F2L 19: F′ U F U2 R U R′.',
  },
  {
    id: 'f2l-21',
    number: 21,
    code: 'F2L 21',
    nameVi: 'Dính chéo sai 1 (Trắng Phải + UF/UR tách nhanh)',
    nameEn: 'Mispaired Split 1 (White R)',
    category: 'connected',
    mainAlg: "R U' R' U F' U F U' F' U' F",
    triggers: "(R U' R' U) (F' U F U') (F' U' F)",
    recognitionVi: 'Góc Trắng Phải tại UFR và cạnh dính sai kề mặt Phải cùng màu trên U.',
    recognitionEn: 'Corner White-Right at UFR + edge mispaired at UR sharing top color.',
    fingertrickVi: 'Tách nhanh bằng R U′ R′ U rồi ghép cặp mặt F.',
    fingertrickEn: 'Separate with R U′ R′ U then solve Front-slot pair.',
  },
  {
    id: 'f2l-22',
    number: 22,
    code: 'F2L 22',
    nameVi: 'Dính chéo sai 2 (Trắng Trước + UF cùng màu)',
    nameEn: 'Mispaired Split 2 (White F)',
    category: 'connected',
    mainAlg: "F' U F U' R U' R' U R U R'",
    triggers: "(F' U F U') (R U' R' U) (R U R')",
    recognitionVi: 'Đối xứng gương F2L 21: Trắng Trước tại UFR + cạnh dính sai kề mặt Trước.',
    recognitionEn: 'Corner White-Front at UFR + edge mispaired at UF sharing top color.',
    fingertrickVi: 'F′ U F U′ tách cặp rồi R U′ R′ U R U R′.',
    fingertrickEn: 'Symmetric mirror of F2L 21.',
  },
  {
    id: 'f2l-23',
    number: 23,
    code: 'F2L 23',
    nameVi: 'Dính ngược kề mặt Phải (Trắng Phải)',
    nameEn: 'Connected Backwards Right',
    category: 'connected',
    mainAlg: "R U' R' U R U' R' U2 R U' R'",
    triggers: "(R U' R' U) (R U' R') U2 (R U' R')",
    recognitionVi: 'Cặp dính ngược ngay bên Phải (góc Trắng Phải + cạnh UR kề sai).',
    recognitionEn: 'Corner (White R) & edge at UR mispaired side-by-side.',
    fingertrickVi: 'Thuần 2-gen R-U hoặc dùng R′ F R F′ làm Sledgehammer.',
    fingertrickEn: 'Pure 2-gen R-U flow.',
  },
  {
    id: 'f2l-24',
    number: 24,
    code: 'F2L 24',
    nameVi: 'Dính ngược kề mặt Trước (Trắng Trước)',
    nameEn: 'Connected Backwards Front',
    category: 'connected',
    mainAlg: "F' U F U' F' U F U2 F' U F",
    triggers: "(F' U F U') (F' U F) U2 (F' U F)",
    recognitionVi: 'Cặp dính ngược ngay phía Trước (góc Trắng Trước + cạnh UF kề sai).',
    recognitionEn: 'Corner (White F) & edge at UF mispaired side-by-side.',
    fingertrickVi: 'Đối xứng gương của F2L 23 trên mặt F.',
    fingertrickEn: 'Front mirror of F2L 23.',
  },

  // --- 5. CORNER IN FR SLOT, EDGE IN U (6) ---
  {
    id: 'f2l-25',
    number: 25,
    code: 'F2L 25',
    nameVi: 'Góc đúng ở Slot + Cạnh ở UF',
    nameEn: 'Corner Solved in Slot + Edge UF',
    category: 'cornerInSlot',
    mainAlg: "U R U' R' U' F' U F",
    triggers: "(U R U' R') (U' F' U F)",
    recognitionVi: 'Góc Trắng đã nằm ĐÚNG hướng ở góc DFR, cạnh đang nằm ở UF (màu trước khớp F).',
    recognitionEn: 'Corner solved at DFR, edge at UF matching Front center.',
    fingertrickVi: 'Tách nhẹ bằng (U R U′ R′) rồi (U′ F′ U F) — đúng công thức nhét cạnh tầng 2 của LBL!',
    fingertrickEn: 'Standard beginner second-layer right insert!',
  },
  {
    id: 'f2l-26',
    number: 26,
    code: 'F2L 26',
    nameVi: 'Góc đúng ở Slot + Cạnh ở UR',
    nameEn: 'Corner Solved in Slot + Edge UR',
    category: 'cornerInSlot',
    mainAlg: "U' F' U F U R U' R'",
    triggers: "(U' F' U F) (U R U' R')",
    recognitionVi: 'Góc đã nằm ĐÚNG ở DFR, cạnh nằm ở UR (màu phải khớp R).',
    recognitionEn: 'Corner solved at DFR, edge at UR matching Right center.',
    fingertrickVi: 'Công thức nhét cạnh trái-vào-phải của LBL: (U′ F′ U F) (U R U′ R′).',
    fingertrickEn: 'Standard second-layer left-to-slot insert.',
  },
  {
    id: 'f2l-27',
    number: 27,
    code: 'F2L 27',
    nameVi: 'Góc Trắng Phải trong Slot + Cạnh ở UF',
    nameEn: 'Corner White R in Slot + Edge UF',
    category: 'cornerInSlot',
    mainAlg: "R U' R' U R U' R'",
    triggers: "(R U' R' U) (R U' R')",
    recognitionVi: 'Góc nằm trong khe DFR với Trắng quay sang Phải, cạnh nằm sẵn ở trên.',
    recognitionEn: 'Corner twisted White-Right at DFR, edge in U.',
    fingertrickVi: '7 bước siêu nhanh R U′ R′ U R U′ R′!',
    fingertrickEn: 'Fast 7-move 2-gen R U′ R′ U R U′ R′.',
  },
  {
    id: 'f2l-28',
    number: 28,
    code: 'F2L 28',
    nameVi: 'Góc Trắng Trước trong Slot + Cạnh ở UF',
    nameEn: 'Corner White F in Slot + Edge UF',
    category: 'cornerInSlot',
    mainAlg: "R U R' U' R U R'",
    triggers: "(R U R' U') R U R'",
    recognitionVi: 'Góc nằm trong khe DFR với Trắng quay ra Trước.',
    recognitionEn: 'Corner twisted White-Front at DFR, edge at UF.',
    fingertrickVi: 'Sexy Move + R U R′ — kết thúc trong 0.5 giây!',
    fingertrickEn: 'Sexy Move + R U R′ (7 moves)!',
  },
  {
    id: 'f2l-29',
    number: 29,
    code: 'F2L 29',
    nameVi: 'Góc Trắng Trước trong Slot + Cạnh ở UR',
    nameEn: 'Corner White F in Slot + Edge UR',
    category: 'cornerInSlot',
    mainAlg: "F' U F U' F' U F",
    triggers: "(F' U F U') (F' U F)",
    speedAlg: "y' R' U R U' R' U R",
    recognitionVi: 'Góc trong khe DFR (Trắng Trước), cạnh ở UR.',
    recognitionEn: 'Corner White-Front at DFR, edge at UR.',
    fingertrickVi: 'F′ U F U′ F′ U F (hoặc y′ 2-gen).',
    fingertrickEn: 'Front mirror of F2L 27.',
  },
  {
    id: 'f2l-30',
    number: 30,
    code: 'F2L 30',
    nameVi: 'Góc Trắng Phải trong Slot + Cạnh ở UR',
    nameEn: 'Corner White R in Slot + Edge UR',
    category: 'cornerInSlot',
    mainAlg: "F' U' F U F' U' F",
    triggers: "(F' U' F U) (F' U' F)",
    speedAlg: "y' R' U' R U R' U' R",
    recognitionVi: 'Góc trong khe DFR (Trắng Phải), cạnh ở UR.',
    recognitionEn: 'Corner White-Right at DFR, edge at UR.',
    fingertrickVi: 'Left-Sexy mặt F: (F′ U′ F U) F′ U′ F.',
    fingertrickEn: 'Front inverse mirror of F2L 28.',
  },

  // --- 6. EDGE IN FR SLOT, CORNER IN U (6) ---
  {
    id: 'f2l-31',
    number: 31,
    code: 'F2L 31',
    nameVi: 'Cạnh đúng trong Slot + Góc Trắng Phải',
    nameEn: 'Edge Solved in Slot + White R',
    category: 'edgeInSlot',
    mainAlg: "U R U' R' U R U' R'",
    triggers: "U (R U' R' U) (R U' R')",
    recognitionVi: 'Cạnh đã nằm đúng trong khe FR, góc ở UFR có Trắng hướng Phải.',
    recognitionEn: 'Edge solved in FR slot, corner at UFR with White facing Right.',
    fingertrickVi: 'U R U′ R′ kéo lên ghép thẳng với góc rồi lắp lại!',
    fingertrickEn: '2-gen R-U in 8 moves.',
  },
  {
    id: 'f2l-32',
    number: 32,
    code: 'F2L 32',
    nameVi: 'Cạnh đúng trong Slot + Góc Trắng Trước',
    nameEn: 'Edge Solved in Slot + White F',
    category: 'edgeInSlot',
    mainAlg: "U' F' U F U' F' U F",
    triggers: "U' (F' U F U') (F' U F)",
    speedAlg: "y' U' R' U R U' R' U R",
    recognitionVi: 'Cạnh đã đúng trong khe FR, góc ở UFR có Trắng hướng Trước.',
    recognitionEn: 'Edge solved in FR slot, corner at UFR with White facing Front.',
    fingertrickVi: 'U′ F′ U F U′ F′ U F.',
    fingertrickEn: 'Mirror of F2L 31.',
  },
  {
    id: 'f2l-33',
    number: 33,
    code: 'F2L 33',
    nameVi: 'Cạnh đúng trong Slot + Góc Trắng Lên',
    nameEn: 'Edge Solved in Slot + White Up',
    category: 'edgeInSlot',
    mainAlg: "R U R' U' R U R' U' R U R'",
    triggers: "(R U R' U')2 R U R'",
    recognitionVi: 'Cạnh nằm đúng trong khe FR, góc ở UFR có mặt Trắng ngửa lên U.',
    recognitionEn: 'Edge solved in FR slot, corner at UFR with White facing Up.',
    fingertrickVi: '2 lần Sexy Move + R U R′ (chính là Triple Sexy bỏ U′ cuối!).',
    fingertrickEn: 'Triple Sexy Move minus final U′ — instant muscle memory!',
  },
  {
    id: 'f2l-34',
    number: 34,
    code: 'F2L 34',
    nameVi: 'Cạnh lật ngược trong Slot + Góc Trắng Phải',
    nameEn: 'Edge Flipped in Slot + White R',
    category: 'edgeInSlot',
    mainAlg: "U' R U' R' U F' U F",
    triggers: "(U' R U' R') U (F' U F)",
    recognitionVi: 'Cạnh nằm trong khe FR nhưng bị LẬT NGƯỢC; góc Trắng Phải ở UFR.',
    recognitionEn: 'Edge flipped inside FR slot, corner White facing Right.',
    fingertrickVi: '8 bước U′ R U′ R′ rồi U F′ U F không cần xoay khối!',
    fingertrickEn: '8 moves rotationless: U′ R U′ R′ U F′ U F.',
  },
  {
    id: 'f2l-35',
    number: 35,
    code: 'F2L 35',
    nameVi: 'Cạnh lật ngược trong Slot + Góc Trắng Trước',
    nameEn: 'Edge Flipped in Slot + White F',
    category: 'edgeInSlot',
    mainAlg: "U F' U F U' R U' R'",
    triggers: "(U F' U F) U' (R U' R')",
    recognitionVi: 'Cạnh lật ngược trong khe FR; góc Trắng Trước ở UFR.',
    recognitionEn: 'Edge flipped inside FR slot, corner White facing Front.',
    fingertrickVi: 'Đối xứng gương F2L 34: U F′ U F U′ R U′ R′.',
    fingertrickEn: 'Mirror of F2L 34: U F′ U F U′ R U′ R′.',
  },
  {
    id: 'f2l-36',
    number: 36,
    code: 'F2L 36',
    nameVi: 'Cạnh lật ngược trong Slot + Góc Trắng Lên',
    nameEn: 'Edge Flipped in Slot + White Up',
    category: 'edgeInSlot',
    mainAlg: "R U R' U' R U' R' U F' U' F",
    triggers: "(R U R' U') R U' R' U (F' U' F)",
    recognitionVi: 'Cạnh lật ngược trong khe FR + góc Trắng ngửa lên U.',
    recognitionEn: 'Edge flipped in FR slot, corner White facing Up.',
    fingertrickVi: 'Sexy Move tách cạnh + R U′ R′ + U F′ U′ F.',
    fingertrickEn: 'Sexy Move + R U′ R′ + U F′ U′ F.',
  },

  // --- 7. BOTH CORNER & EDGE IN FR SLOT (5) ---
  {
    id: 'f2l-37',
    number: 37,
    code: 'F2L 37',
    nameVi: 'Góc đúng + Cạnh lật ngược tại Slot',
    nameEn: 'Corner Solved + Edge Flipped in Slot',
    category: 'bothInSlot',
    mainAlg: "R2 U2 F R2 F' U2 R' U R'",
    triggers: "R2 U2 F R2 F' U2 R' U R'",
    altAlgs: ["R U' R' U' R U R' U2 R U' R' U' R U R'"],
    recognitionVi: 'Cả cặp nằm đúng khe FR nhưng viên CẠNH bị lật ngược (góc đã đúng).',
    recognitionEn: 'Corner solved, edge flipped inside FR slot.',
    fingertrickVi: '9 bước R2 U2 F R2 F′ U2 R′ U R′ cực ngắn thay thế cho cách tách ra ghép lại!',
    fingertrickEn: 'Famous 9-move flipped-edge slot algorithm!',
  },
  {
    id: 'f2l-38',
    number: 38,
    code: 'F2L 38',
    nameVi: 'Cạnh đúng + Góc Trắng Phải tại Slot',
    nameEn: 'Edge Solved + Corner White R in Slot',
    category: 'bothInSlot',
    mainAlg: "R U' R' U' R U R' U2 R U' R'",
    triggers: "(R U' R' U') (R U R') U2 (R U' R')",
    recognitionVi: 'Cạnh đúng màu ở FR, góc bị xoắn với Trắng hướng sang Phải.',
    recognitionEn: 'Edge solved in FR, corner twisted White-Right in slot.',
    fingertrickVi: '100% 2-gen R-U: R U′ R′ tách ra, ghép lại liền mạch.',
    fingertrickEn: 'Pure 2-gen R-U flow.',
  },
  {
    id: 'f2l-39',
    number: 39,
    code: 'F2L 39',
    nameVi: 'Cạnh đúng + Góc Trắng Trước tại Slot',
    nameEn: 'Edge Solved + Corner White F in Slot',
    category: 'bothInSlot',
    mainAlg: "R U' R' U R U2 R' U R U' R'",
    triggers: "(R U' R' U) R U2 R' U (R U' R')",
    recognitionVi: 'Cạnh đúng màu ở FR, góc bị xoắn với Trắng hướng ra Trước.',
    recognitionEn: 'Edge solved in FR, corner twisted White-Front in slot.',
    fingertrickVi: '100% 2-gen R-U trơn tru.',
    fingertrickEn: 'Pure 2-gen R-U.',
  },
  {
    id: 'f2l-40',
    number: 40,
    code: 'F2L 40',
    nameVi: 'Góc Trắng Trước + Cạnh lật ngược tại Slot',
    nameEn: 'Corner White F + Edge Flipped in Slot',
    category: 'bothInSlot',
    mainAlg: expandWideAlgToURFDLB("r U' r' U2 r U r' R U R'"),
    triggers: "(r U' r') U2 (r U r') (R U R')",
    speedAlg: "r U' r' U2 r U r' R U R'",
    recognitionVi: 'Cả hai đều sai: Trắng hướng Trước và cạnh bị lật ngược trong khe FR.',
    recognitionEn: 'Corner White-Front + flipped edge both stuck in FR slot.',
    fingertrickVi: 'Bản speedcube r U′ r′ U2 r U r′ R U R′ chỉ 10 bước!',
    fingertrickEn: 'Ultra-fast wide-r alg: (r U′ r′) U2 (r U r′) (R U R′).',
  },
  {
    id: 'f2l-41',
    number: 41,
    code: 'F2L 41',
    nameVi: 'Góc Trắng Phải + Cạnh lật ngược tại Slot',
    nameEn: 'Corner White R + Edge Flipped in Slot',
    category: 'bothInSlot',
    mainAlg: expandWideAlgToURFDLB("R U' R' r U' r' U2 r U r'"),
    triggers: "(R U' R') (r U' r') U2 (r U r')",
    speedAlg: "R U' R' r U' r' U2 r U r'",
    recognitionVi: 'Cả hai đều sai: Trắng hướng Phải và cạnh bị lật ngược trong khe FR.',
    recognitionEn: 'Corner White-Right + flipped edge both stuck in FR slot.',
    fingertrickVi: 'Lấy ra bằng R U′ R′ rồi dùng cụm wide-r hệt F2L 40!',
    fingertrickEn: 'Extract R U′ R′ then same wide-r insert as F2L 40.',
  },
];

// ============================================================================
// ALL 57 OLL CASES
// ============================================================================
export const OLL_CASES: readonly OllCase[] = [
  // --- OCLL (All Edges Oriented - 2-Look OLL 21..27) ---
  {
    id: 'oll-27',
    number: 27,
    code: 'OLL 27',
    nameVi: 'Sune (Con cá xuôi)',
    nameEn: 'Sune',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: "R U R' U R U2 R'",
    triggers: "(R U R' U) (R U2 R')",
    recognitionVi: 'Dấu cộng Vàng + 1 góc Vàng ở Trước-Trái; góc Trước-Phải có Vàng hướng sang Phải.',
    recognitionEn: 'Yellow cross + 1 Yellow corner at Front-Left; Front-Right Yellow faces Right.',
    fingertrickVi: 'Quốc dân 2-gen R-U: ngón trỏ phải kéo U, cổ tay R giữ mượt một nhịp.',
    fingertrickEn: 'Classic 2-gen R-U trigger: right index U flicks and single wrist flow.',
  },
  {
    id: 'oll-26',
    number: 26,
    code: 'OLL 26',
    nameVi: 'Anti-Sune (Con cá ngược)',
    nameEn: 'Anti-Sune',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: "R U2 R' U' R U' R'",
    triggers: "(R U2 R') U' (R U' R')",
    altAlgs: ["R' U' R U' R' U2 R"],
    recognitionVi: 'Dấu cộng Vàng + 1 góc Vàng ở Sau-Phải; góc Trước-Phải có Vàng hướng ra Trước.',
    recognitionEn: 'Yellow cross + 1 Yellow corner at Back-Right; Front-Right Yellow faces Front.',
    fingertrickVi: 'Ngược hoàn toàn với Sune — U2 bằng double-flick tay trái hoặc phải.',
    fingertrickEn: 'Inverse of Sune — U2 with left or right index double-flick.',
  },
  {
    id: 'oll-21',
    number: 21,
    code: 'OLL 21',
    nameVi: 'Chữ H (2 cặp đèn pha đối)',
    nameEn: 'H / Cross Symmetric',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: "R U2 R' U' R U R' U' R U' R'",
    triggers: "R U2 R' U' (R U R' U') R U' R'",
    altAlgs: ["F R U R' U' R U R' U' R U R' U' F'"],
    recognitionVi: 'Dấu cộng Vàng + 0 góc Vàng, 2 cặp đèn pha đối diện ở Trước và Sau.',
    recognitionEn: 'Yellow cross + 0 corners oriented, opposing headlights on Front and Back.',
    fingertrickVi: 'Anti-Sune lồng Sexy Move ở giữa — giữ nhịp R-U không đổi grip.',
    fingertrickEn: 'Double Sexy in an Anti-Sune shell — pure R-U without regripping.',
  },
  {
    id: 'oll-22',
    number: 22,
    code: 'OLL 22',
    nameVi: 'Chữ Pi / Bruno',
    nameEn: 'Pi / Bruno',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: "R U2 R2 U' R2 U' R2 U2 R",
    triggers: "R U2 (R2 U') (R2 U') R2 U2 R",
    recognitionVi: 'Dấu cộng Vàng + 0 góc Vàng: 1 đèn pha bên Trái, 2 góc phải chĩa trước-sau.',
    recognitionEn: 'Yellow cross + 0 corners: headlights on Left, outward stickers on Right.',
    fingertrickVi: 'Thuần R2-U rất nhanh: đặt ngón cái phải ở mặt F và cuộn cổ tay liên tiếp.',
    fingertrickEn: 'Fast R2-U rolling rhythm — thumb on F and roll continuously.',
  },
  {
    id: 'oll-23',
    number: 23,
    code: 'OLL 23',
    nameVi: 'Thế U (Đèn pha Trước)',
    nameEn: 'U / Headlights',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: "R2 D R' U2 R D' R' U2 R'",
    triggers: "R2 D (R' U2 R) D' (R' U2 R')",
    recognitionVi: 'Dấu cộng Vàng + 2 góc Sau đã Vàng; 2 góc Trước tạo đèn pha hướng ra Trước.',
    recognitionEn: 'Yellow cross with Back 2 corners Yellow and Front headlights.',
    fingertrickVi: 'Ngón áp út trái đẩy D và kéo D′ mượt — công thức 9 bước chuẩn giải đấu.',
    fingertrickEn: 'Left ring finger handles D push and D′ pull cleanly in 9 moves.',
  },
  {
    id: 'oll-24',
    number: 24,
    code: 'OLL 24',
    nameVi: 'Chameleon (Tắc kè)',
    nameEn: 'T / Chameleon',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: expandWideAlgToURFDLB("r U R' U' r' F R F'"),
    triggers: "r U R' U' r' F R F'",
    speedAlg: "r U R' U' r' F R F'",
    recognitionVi: 'Dấu cộng Vàng + 2 góc Phải đã Vàng; 2 góc Trái hướng ra Trước và Sau.',
    recognitionEn: 'Yellow cross with Right 2 corners Yellow; Left corners face Front and Back.',
    fingertrickVi: 'Bản r U R′ U′ r′ F R F′ là một trong những OLL nhanh nhất thế giới.',
    fingertrickEn: 'r U R′ U′ r′ F R F′ executes smoothly in under 0.6s.',
  },
  {
    id: 'oll-25',
    number: 25,
    code: 'OLL 25',
    nameVi: 'Bowtie (Nơ bướm / Thế L)',
    nameEn: 'L / Bowtie',
    category: 'ocll',
    isTwoLook: true,
    mainAlg: "F' L F R' F' L' F R",
    triggers: "(F' L F R') (F' L' F R)",
    speedAlg: "x' R U R' D R U' R' D' x",
    recognitionVi: 'Dấu cộng Vàng + 2 góc Vàng nằm chéo (Trước-Phải và Sau-Trái).',
    recognitionEn: 'Yellow cross with 2 diagonal corners Yellow (Front-Right and Back-Left).',
    fingertrickVi: 'Commutator 8 bước cực gọn — bản x′ dùng D/D′ ngón áp út trái.',
    fingertrickEn: 'Pure 8-move corner commutator; x′ version uses left ring D/D′.',
  },

  // --- DOT CASES (0 Edges Oriented: OLL 1, 2, 3, 4, 17, 18, 19, 20) ---
  {
    id: 'oll-1',
    number: 1,
    code: 'OLL 1',
    nameVi: 'Chấm đối xứng (Đôi đèn pha)',
    nameEn: 'Runway (Dot + Double Headlights)',
    category: 'dot',
    mainAlg: "R U2 R2 F R F' U2 R' F R F'",
    triggers: "R U2 R2 (F R F') U2 (R' F R F')",
    recognitionVi: '0 cạnh Vàng (chấm đơn) + 2 cặp đèn pha Vàng ở hai bên Trái và Phải.',
    recognitionEn: 'Dot (0 U edges) with Yellow headlights on both Left and Right.',
    fingertrickVi: 'Chia 2 cụm rõ ràng: R U2 R2 (F R F′) rồi U2 Sledgehammer.',
    fingertrickEn: 'Split into R U2 R2 (F R F′) followed by U2 Sledgehammer.',
  },
  {
    id: 'oll-2',
    number: 2,
    code: 'OLL 2',
    nameVi: 'Zamboni (Chấm + Đèn pha Trái)',
    nameEn: 'Zamboni (Dot 2)',
    category: 'dot',
    mainAlg: expandWideAlgToURFDLB("r U r' U2 r U2 R' U2 R U' r'"),
    triggers: "(F R U R' U' F') (f R U R' U' f')",
    speedAlg: "F R U R' U' F' f R U R' U' f'",
    recognitionVi: 'Chấm đơn; 1 đèn pha bên Trái, 2 góc phải hướng Trước và Sau.',
    recognitionEn: 'Dot pattern with headlights on Left and outward corners on Right.',
    fingertrickVi: 'Dễ nhớ: chạy F Sexy F′ rồi f Sexy f′ (hoặc bản r U r′ U2...).',
    fingertrickEn: 'Easy pair: F (R U R′ U′) F′ then f (R U R′ U′) f′.',
  },
  {
    id: 'oll-3',
    number: 3,
    code: 'OLL 3',
    nameVi: 'Anti-Mouse (Chấm + 1 góc Sau-Phải)',
    nameEn: 'Anti-Mouse (Dot 3)',
    category: 'dot',
    mainAlg: expandWideAlgToURFDLB("f R U R' U' f' U' F R U R' U' F'"),
    triggers: "(f R U R' U' f') U' (F R U R' U' F')",
    speedAlg: "f R U R' U' f' U' F R U R' U' F'",
    recognitionVi: '1 góc Vàng ở Sau-Phải; 3 góc còn lại xoay chong chóng ngược KĐH.',
    recognitionEn: 'Dot + 1 corner at Back-Right; remaining 3 corners spiral counterclockwise.',
    fingertrickVi: 'f Sexy f′ + U′ + F Sexy F′.',
    fingertrickEn: 'f-sexy-f′ U′ F-sexy-F′.',
  },
  {
    id: 'oll-4',
    number: 4,
    code: 'OLL 4',
    nameVi: 'Mouse (Chấm + 1 góc Trước-Phải)',
    nameEn: 'Mouse (Dot 4)',
    category: 'dot',
    mainAlg: expandWideAlgToURFDLB("f R U R' U' f' U F R U R' U' F'"),
    triggers: "(f R U R' U' f') U (F R U R' U' F')",
    speedAlg: "f R U R' U' f' U F R U R' U' F'",
    recognitionVi: '1 góc Vàng ở Trước-Phải; 3 góc còn lại xoay chong chóng thuận KĐH.',
    recognitionEn: 'Dot + 1 corner at Front-Right; remaining 3 corners spiral clockwise.',
    fingertrickVi: 'Đối xứng với OLL 3: đổi U′ thành U giữa hai cụm.',
    fingertrickEn: 'Replace U′ with U between f-sexy-f′ and F-sexy-F′.',
  },
  {
    id: 'oll-17',
    number: 17,
    code: 'OLL 17',
    nameVi: 'Slash (Đường chéo chấm)',
    nameEn: 'Slash / Diagonal Dot',
    category: 'dot',
    mainAlg: "R U R' U R' F R F' U2 R' F R F'",
    triggers: "(R U R' U) (R' F R F') U2 (R' F R F')",
    recognitionVi: '0 cạnh Vàng + 2 góc Vàng đối chéo (Trước-Trái và Sau-Phải).',
    recognitionEn: 'Dot + 2 diagonal corners oriented (Front-Left and Back-Right).',
    fingertrickVi: 'Mở bằng R U R′ U rồi double Sledgehammer cách bởi U2.',
    fingertrickEn: 'R U R′ U into double Sledgehammer separated by U2.',
  },
  {
    id: 'oll-18',
    number: 18,
    code: 'OLL 18',
    nameVi: 'Crown (Vương miện)',
    nameEn: 'Crown',
    category: 'dot',
    mainAlg: expandWideAlgToURFDLB("r U R' U R U2 r2 U' R U' R' U2 r"),
    triggers: "(r U R' U R U2 r') (r' U' R U' R' U2 r)",
    speedAlg: "r U R' U R U2 r2 U' R U' R' U2 r",
    recognitionVi: '0 cạnh Vàng + 2 góc Vàng ở hàng Trước; 2 góc Sau chĩa thẳng ra Sau (đèn pha Sau).',
    recognitionEn: 'Dot + Front 2 corners Yellow; Back 2 corners form headlights facing Back.',
    fingertrickVi: 'Fat Sune (r U R′ U R U2 r′) nối thẳng sang Fat Anti-Sune ngược!',
    fingertrickEn: 'Wide Sune straight into Left-Back wide Sune canceling r′ r′ into r2.',
  },
  {
    id: 'oll-19',
    number: 19,
    code: 'OLL 19',
    nameVi: 'Bunny (Tai thỏ)',
    nameEn: 'Bunny',
    category: 'dot',
    mainAlg: expandWideAlgToURFDLB("r' R U R U R' U' r R2 F R F'"),
    triggers: "(r' R U) (R U R' U') (r R2) (F R F')",
    speedAlg: "r' R U R U R' U' r R2 F R F'",
    altAlgs: ["R' U2 F R U R' U' F2 U2 F R"],
    recognitionVi: '0 cạnh Vàng + 2 góc Vàng ở hàng Trước; 2 góc Sau hướng sang Trái và Phải.',
    recognitionEn: 'Dot + Front 2 corners Yellow; Back corners face Left and Right.',
    fingertrickVi: 'r′ R thực chất là slice M, bám nhịp M U Sexy rồi M′ Sledgehammer.',
    fingertrickEn: 'Starts with M U (r′ R U), Sexy move, then finishes cleanly with F R F′.',
  },
  {
    id: 'oll-20',
    number: 20,
    code: 'OLL 20',
    nameVi: 'Chấm X (4 góc đều Vàng)',
    nameEn: 'X-Checkers (4 Corners Dot)',
    category: 'dot',
    mainAlg: expandWideAlgToURFDLB("r U R' U' M2 U R U' R' U' M'"),
    triggers: "(r U R' U') M2 (U R U' R') U' M'",
    speedAlg: "r U R' U' M2 U R U' R' U' M'",
    recognitionVi: 'Tâm + 4 góc màu Vàng (hình dấu X), cả 4 cạnh chưa lật.',
    recognitionEn: 'Center + all 4 corners Yellow (X-pattern), 0 edges oriented.',
    fingertrickVi: 'M2 U R U′ R′ U′ M′ — tận dụng ngón đeo nhẫn trái flick M2.',
    fingertrickEn: 'M-slice classic with left ring M2 double-flick.',
  },

  // --- LINE / I-SHAPES (OLL 51, 52, 55, 56) ---
  {
    id: 'oll-51',
    number: 51,
    code: 'OLL 51',
    nameVi: 'Chai nước nằm ngang (Line)',
    nameEn: 'Bottlecap / Ant',
    category: 'line',
    mainAlg: expandWideAlgToURFDLB("f R U R' U' R U R' U' f'"),
    triggers: "f (R U R' U')2 f'",
    speedAlg: "f R U R' U' R U R' U' f'",
    recognitionVi: 'Đường thẳng Vàng nằm ngang + 1 đèn pha bên Trái + 2 góc phải hướng Trước/Sau.',
    recognitionEn: 'Horizontal Yellow bar + Left headlights + Right outward corners.',
    fingertrickVi: 'Cực kỳ dễ nhớ: f + Double Sexy + f′.',
    fingertrickEn: 'Super easy: f + 2x(R U R′ U′) + f′.',
  },
  {
    id: 'oll-52',
    number: 52,
    code: 'OLL 52',
    nameVi: 'Dòng gạo (Line + Cột Phải)',
    nameEn: 'Rice Cooker',
    category: 'line',
    mainAlg: "R' F' U' F U' R U R' U R",
    triggers: "(R' F' U' F) U' (R U R' U R)",
    speedAlg: "R U R' U R U' B U' B' R'",
    recognitionVi: 'Đường thẳng Vàng nằm dọc + đèn pha Phải + 2 góc trái hướng Trước/Sau.',
    recognitionEn: 'Vertical Yellow bar + Right headlights + Left outward corners.',
    fingertrickVi: '9 bước mượt R′-F′-U′-F U′ R U R′ U R tránh B move.',
    fingertrickEn: 'Rotationless R′-F′-U′-F U′ R U R′ U R avoids awkward B turns.',
  },
  {
    id: 'oll-55',
    number: 55,
    code: 'OLL 55',
    nameVi: 'Đường cao tốc (Line đối xứng)',
    nameEn: 'Highway',
    category: 'line',
    mainAlg: "R U2 R2 U' R U' R' U2 F R F'",
    triggers: "R U2 R2 U' R U' R' U2 (F R F')",
    recognitionVi: 'Đường thẳng Vàng nằm ngang + 2 cặp đèn pha đối diện ở Trái và Phải.',
    recognitionEn: 'Horizontal Yellow bar + opposing headlights on both Left and Right.',
    fingertrickVi: 'R U2 R2 U′ R U′ R′ U2 rồi kết F R F′ gọn gàng.',
    fingertrickEn: 'Clean 2-gen flow ending with U2 (F R F′).',
  },
  {
    id: 'oll-56',
    number: 56,
    code: 'OLL 56',
    nameVi: 'Đèn đường (Line + 2 thanh trước/sau)',
    nameEn: 'Streetlights',
    category: 'line',
    mainAlg: expandWideAlgToURFDLB("r U r' U R U' R' U R U' R' r U' r'"),
    triggers: "(r U r') (U R U' R')2 (r U' r')",
    speedAlg: "r U r' U R U' R' U R U' R' r U' r'",
    recognitionVi: 'Đường thẳng Vàng nằm ngang + 2 góc trước hướng Trước và 2 góc sau hướng Sau.',
    recognitionEn: 'Horizontal bar + 2 corners facing Front and 2 corners facing Back.',
    fingertrickVi: 'r U r′ mở đầu, 2 lần U R U′ R′, đóng bằng r U′ r′.',
    fingertrickEn: 'Frame two inverse-sexy triggers inside (r U r′) ... (r U′ r′).',
  },

  // --- T-SHAPES (OLL 33, 45) ---
  {
    id: 'oll-33',
    number: 33,
    code: 'OLL 33',
    nameVi: 'Chữ T (Sledgehammer)',
    nameEn: 'T-Key / Sledgehammer T',
    category: 't',
    mainAlg: "R U R' U' R' F R F'",
    triggers: "(R U R' U') (R' F R F')",
    recognitionVi: 'Hình chữ T Vàng + 2 góc trái hướng Trước/Sau; 2 ô bên phải chĩa sang Phải? Không: 2 thanh Vàng đối diện ở Trước & Sau.',
    recognitionEn: 'Yellow T-shape with Front/Back headlights on the open side.',
    fingertrickVi: 'Sexy Move + Sledgehammer — công thức 8 bước quen thuộc nhất CFOP!',
    fingertrickEn: 'Sexy Move + Sledgehammer — one of the very first 1-Look OLLs to learn.',
  },
  {
    id: 'oll-45',
    number: 45,
    code: 'OLL 45',
    nameVi: 'Chữ T có đèn pha Trái',
    nameEn: 'Suit / T-Headlights',
    category: 't',
    mainAlg: "F R U R' U' F'",
    triggers: "F (R U R' U') F'",
    recognitionVi: 'Hình chữ T Vàng + cặp đèn pha nằm ở bên Trái, 2 góc phải hướng Trước và Sau.',
    recognitionEn: 'Yellow T-shape with headlights on the Left side.',
    fingertrickVi: 'Chính là công thức 2-Look tạo chữ thập F (R U R′ U′) F′ — cực nhanh!',
    fingertrickEn: 'Literally the 6-move FRURUF trigger! Instant recognition & execution.',
  },

  // --- P-SHAPES (OLL 31, 32, 43, 44) ---
  {
    id: 'oll-31',
    number: 31,
    code: 'OLL 31',
    nameVi: 'Chữ P ngửa phải',
    nameEn: 'Couch (P Right)',
    category: 'p',
    mainAlg: "R' U' F U R U' R' F' R",
    triggers: "R' U' F (U R U' R') F' R",
    recognitionVi: 'Khối 2×3 chữ P ở bên Phải + cạnh trước chưa lật; mặt Trước có đèn pha? Không: đèn pha ở bên Trái.',
    recognitionEn: 'Vertical P-shape on Right with Front-Left outward corner facing Front.',
    fingertrickVi: 'R′ U′ F kết hợp Inverse Sexy rồi F′ R.',
    fingertrickEn: 'Setup into (U R U′ R′) inside R′ U′ F ... F′ R.',
  },
  {
    id: 'oll-32',
    number: 32,
    code: 'OLL 32',
    nameVi: 'Chữ P ngửa trái',
    nameEn: 'Anti-Couch (P Left)',
    category: 'p',
    mainAlg: "L U F' U' L' U L F L'",
    triggers: "L U F' (U' L' U L) F L'",
    altAlgs: ["R U B' U' R' U R B R'"],
    recognitionVi: 'Đối xứng gương của OLL 31: chữ P nằm bên Trái.',
    recognitionEn: 'Mirror of OLL 31: P-shape on the Left side.',
    fingertrickVi: 'Làm bằng tay trái y hệt OLL 31 (L U F′ U′ L′ U L F L′).',
    fingertrickEn: 'Left-hand mirror of OLL 31 (L U F′ U′ L′ U L F L′).',
  },
  {
    id: 'oll-43',
    number: 43,
    code: 'OLL 43',
    nameVi: 'Chữ P thuận (Bấm F′)',
    nameEn: 'Anti-P',
    category: 'p',
    mainAlg: "F' U' L' U L F",
    triggers: "F' (U' L' U L) F",
    altAlgs: ["R' U' F' U F R"],
    recognitionVi: 'Chữ P bên Phải với thanh 3 ô Vàng liên tiếp dọc mặt Phải.',
    recognitionEn: 'P-shape on Left with vertical 3-bar on Left edge.',
    fingertrickVi: 'F′ (U′ L′ U L) F hoặc bản tay phải R′ U′ F′ U F R đều 6 bước!',
    fingertrickEn: '6-move trigger: F′ (U′ L′ U L) F or right-handed R′ U′ F′ U F R.',
  },
  {
    id: 'oll-44',
    number: 44,
    code: 'OLL 44',
    nameVi: 'Chữ P ngược (f R U R′ U′ f′)',
    nameEn: 'P-Shape (Wide FRURUF)',
    category: 'p',
    mainAlg: expandWideAlgToURFDLB("f R U R' U' f'"),
    triggers: "f (R U R' U') f'",
    speedAlg: "f R U R' U' f'",
    recognitionVi: 'Chữ P nằm ở bên Trái với thanh 3 ô Vàng dọc bên Trái.',
    recognitionEn: 'P-shape on Right with solid vertical 3-bar on Right.',
    fingertrickVi: 'Chính là f (R U R′ U′) f′ quen thuộc của 2-Look OLL!',
    fingertrickEn: 'Literally 6-move wide f (R U R′ U′) f′.',
  },

  // --- C-SHAPES (OLL 34, 46) ---
  {
    id: 'oll-34',
    number: 34,
    code: 'OLL 34',
    nameVi: 'Chữ C có 2 đèn',
    nameEn: 'City (C-Shape)',
    category: 'c',
    mainAlg: "R U R2 U' R' F R U R U' F'",
    triggers: "(R U R2 U') R' F (R U R U') F'",
    recognitionVi: 'Hình chữ C xoay về Phải + 2 góc trái hướng thẳng ra Trước và Sau.',
    recognitionEn: 'C-shape with opposing Yellow stickers facing Front and Back.',
    fingertrickVi: 'R U R2 U′ R′ F R U R U′ F′ — tránh đổi grip ở F.',
    fingertrickEn: 'Thumb on F keeps R U R2 U′ R′ F smooth into R U R U′ F′.',
  },
  {
    id: 'oll-46',
    number: 46,
    code: 'OLL 46',
    nameVi: 'Chữ C + Đèn pha Trái',
    nameEn: 'Seein’ Headlights (C-Shape)',
    category: 'c',
    mainAlg: "R' U' R' F R F' U R",
    triggers: "R' U' (R' F R F') U R",
    recognitionVi: 'Hình chữ C mở sang Phải + cặp đèn pha bên Phải.',
    recognitionEn: 'C-shape opening Left + solid Yellow headlights on Left.',
    fingertrickVi: '8 bước gọn gàng: R′ U′ + Sledgehammer + U R.',
    fingertrickEn: 'R′ U′ + Sledgehammer + U R — just 8 moves.',
  },

  // --- W-SHAPES (OLL 36, 38) ---
  {
    id: 'oll-36',
    number: 36,
    code: 'OLL 36',
    nameVi: 'Chữ W ngược (Wario)',
    nameEn: 'Wario (W-Shape Left)',
    category: 'w',
    mainAlg: "L' U' L U' L' U L U L F' L' F",
    triggers: "(L' U' L U') (L' U L U) (L F' L' F)",
    altAlgs: ["R U R' F' R U R' U' R' F R U' R' F R F'"],
    recognitionVi: 'Bậc thang chữ W chéo từ Sau-Trái xuống Trước-Phải.',
    recognitionEn: 'W-staircase diagonal with headlights/bars pointing Forward-Left.',
    fingertrickVi: 'L′ U′ L U′ L′ U L U kết hợp Sledgehammer tay trái.',
    fingertrickEn: 'Smooth left-hand flow finishing with left Sledgehammer.',
  },
  {
    id: 'oll-38',
    number: 38,
    code: 'OLL 38',
    nameVi: 'Chữ W xuôi (Mario)',
    nameEn: 'Mario (W-Shape Right)',
    category: 'w',
    mainAlg: "R U R' U R U' R' U' R' F R F'",
    triggers: "(R U R' U) (R U' R' U') (R' F R F')",
    recognitionVi: 'Bậc thang chữ W chéo từ Sau-Phải xuống Trước-Trái.',
    recognitionEn: 'W-staircase diagonal mirroring OLL 36.',
    fingertrickVi: 'Mở đầu giống Sune (R U R′ U R U′ R′ U′) rồi Sledgehammer!',
    fingertrickEn: 'First 4 moves look like Sune, reverse back and Sledgehammer.',
  },

  // --- SQUARE SHAPES (OLL 5, 6) ---
  {
    id: 'oll-5',
    number: 5,
    code: 'OLL 5',
    nameVi: 'Hình vuông Sau-Phải',
    nameEn: 'Right Back Square',
    category: 'square',
    mainAlg: expandWideAlgToURFDLB("r' U2 R U R' U r"),
    triggers: "r' U2 (R U R' U) r",
    speedAlg: "r' U2 R U R' U r",
    recognitionVi: 'Khối vuông 2×2 nằm ở góc Sau-Phải.',
    recognitionEn: 'Solid 2×2 Yellow square block at Back-Right.',
    fingertrickVi: '7 bước cực nhanh: Wide Anti-Sune r′ U2 R U R′ U r.',
    fingertrickEn: 'Ultra-fast 7-move Fat Anti-Sune!',
  },
  {
    id: 'oll-6',
    number: 6,
    code: 'OLL 6',
    nameVi: 'Hình vuông Trước-Phải',
    nameEn: 'Right Front Square',
    category: 'square',
    mainAlg: expandWideAlgToURFDLB("r U2 R' U' R U' r'"),
    triggers: "r U2 (R' U' R U') r'",
    speedAlg: "r U2 R' U' R U' r'",
    recognitionVi: 'Khối vuông 2×2 nằm ở góc Trước-Phải.',
    recognitionEn: 'Solid 2×2 Yellow square block at Front-Right.',
    fingertrickVi: '7 bước cực nhanh: Wide Sune-inverse r U2 R′ U′ R U′ r′.',
    fingertrickEn: 'Ultra-fast 7-move Fat Sune mirror!',
  },

  // --- SMALL L SHAPES (OLL 47, 48, 49, 50, 53, 54) ---
  {
    id: 'oll-47',
    number: 47,
    code: 'OLL 47',
    nameVi: 'Chữ L ngược (Anti-Breakneck)',
    nameEn: 'Anti-Breakneck (Small L)',
    category: 'l',
    mainAlg: "R' U' R' F R F' R' F R F' U R",
    triggers: "R' U' (R' F R F')2 U R",
    recognitionVi: 'Chữ L nhỏ (tâm + 2 cạnh kề) + 2 thanh ngoài cùng phía mặt Trước/Sau.',
    recognitionEn: 'Small L-shape at UR-UB with side bars facing outward.',
    fingertrickVi: 'R′ U′ + Double Sledgehammer + U R.',
    fingertrickEn: 'R′ U′ + Double Sledgehammer + U R.',
  },
  {
    id: 'oll-48',
    number: 48,
    code: 'OLL 48',
    nameVi: 'Chữ L thuận (Breakneck)',
    nameEn: 'Breakneck (Small L)',
    category: 'l',
    mainAlg: "F R U R' U' R U R' U' F'",
    triggers: "F (R U R' U')2 F'",
    recognitionVi: 'Chữ L nhỏ ở góc Sau-Trái + 1 đèn pha bên Phải + 2 góc hướng Trước/Sau.',
    recognitionEn: 'Small L-shape with headlights on the Right.',
    fingertrickVi: 'F + Double Sexy + F′ — công thức kinh điển cực dễ nhớ!',
    fingertrickEn: 'F + Double Sexy + F′.',
  },
  {
    id: 'oll-49',
    number: 49,
    code: 'OLL 49',
    nameVi: 'Cò súng Phải (Squeezy)',
    nameEn: 'Right Back Squeezy',
    category: 'l',
    mainAlg: expandWideAlgToURFDLB("r U' r2 U r2 U r2 U' r"),
    triggers: "r U' r2 U r2 U r2 U' r",
    speedAlg: "r U' r2 U r2 U r2 U' r",
    recognitionVi: 'Chữ L nhỏ + 2 cặp thanh (bar) bên Trái và Trước/Sau giống chữ Pi rộng.',
    recognitionEn: 'Small L-shape with opposing bars at Left and Back.',
    fingertrickVi: 'Nhịp giống OLL 22 Pi nhưng bằng wide r/r2!',
    fingertrickEn: 'Wide-r Pi rhythm: r U′ r2 U r2 U r2 U′ r.',
  },
  {
    id: 'oll-50',
    number: 50,
    code: 'OLL 50',
    nameVi: 'Cò súng Phải trước',
    nameEn: 'Right Front Squeezy',
    category: 'l',
    mainAlg: expandWideAlgToURFDLB("r' U r2 U' r2 U' r2 U r'"),
    triggers: "r' U r2 U' r2 U' r2 U r'",
    speedAlg: "r' U r2 U' r2 U' r2 U r'",
    recognitionVi: 'Đối xứng Trước/Sau với OLL 49.',
    recognitionEn: 'Front/Back mirror of OLL 49.',
    fingertrickVi: 'Wide-r Pi đảo hướng: r′ U r2 U′ r2 U′ r2 U r′.',
    fingertrickEn: 'Reversed wide-r Pi flow.',
  },
  {
    id: 'oll-53',
    number: 53,
    code: 'OLL 53',
    nameVi: 'Chảo rán Phải (Frying Pan)',
    nameEn: 'Frying Pan (Left-Back L)',
    category: 'l',
    mainAlg: expandWideAlgToURFDLB("l' U2 L U L' U' L U L' U l"),
    triggers: "l' U2 (L U L' U') (L U L' U) l",
    speedAlg: "l' U2 L U L' U' L U L' U l",
    recognitionVi: 'Chữ L nhỏ với đèn pha nằm bên Trái + 2 góc hướng Trước/Sau.',
    recognitionEn: 'Small L-shape with headlights on the Left side.',
    fingertrickVi: 'l′ U2 rồi Double Left-Sexy l.',
    fingertrickEn: 'l′ U2 into left double-sexy l.',
  },
  {
    id: 'oll-54',
    number: 54,
    code: 'OLL 54',
    nameVi: 'Chảo rán Trái (Anti-Frying Pan)',
    nameEn: 'Anti-Frying Pan (Right-Back L)',
    category: 'l',
    mainAlg: expandWideAlgToURFDLB("r U2 R' U' R U R' U' R U' r'"),
    triggers: "r U2 (R' U' R U) (R' U' R U') r'",
    speedAlg: "r U2 R' U' R U R' U' R U' r'",
    recognitionVi: 'Chữ L nhỏ với đèn pha nằm bên Phải (đối xứng OLL 53).',
    recognitionEn: 'Mirror of OLL 53 with headlights on the Right.',
    fingertrickVi: 'r U2 R′ U′ R U R′ U′ R U′ r′ — lồng Sexy giữa r U2 ... r′.',
    fingertrickEn: 'Double reverse-sexy wrapped inside r U2 ... r′.',
  },

  // --- FISH SHAPES (OLL 9, 10, 35, 37) ---
  {
    id: 'oll-9',
    number: 9,
    code: 'OLL 9',
    nameVi: 'Con cá 1 (Kite xuôi)',
    nameEn: 'Kite (Fish 9)',
    category: 'fish',
    mainAlg: "R U R' U' R' F R2 U R' U' F'",
    triggers: "(R U R' U') R' F R2 (U R' U') F'",
    recognitionVi: 'Hình con cá 4 ô: đầu cá ở Trước-Phải, vây chĩa Trái & Trước.',
    recognitionEn: '4-sticker fish pointing Front-Left / Back-Right with wing at UR.',
    fingertrickVi: 'Bắt đầu Sexy Move rồi R′ F R2 U R′ U′ F′ mượt như T-Perm.',
    fingertrickEn: 'Sexy Move into T-Perm ending R′ F R2 U R′ U′ F′.',
  },
  {
    id: 'oll-10',
    number: 10,
    code: 'OLL 10',
    nameVi: 'Con cá 2 (Kite ngược)',
    nameEn: 'Anti-Kite (Fish 10)',
    category: 'fish',
    mainAlg: "R U R' U R' F R F' R U2 R'",
    triggers: "(R U R' U) (R' F R F') R U2 R'",
    recognitionVi: 'Đối xứng của OLL 9: đầu cá + hướng góc đảo ngược.',
    recognitionEn: 'Mirror of OLL 9 fish pattern.',
    fingertrickVi: 'R U R′ U + Sledgehammer + R U2 R′.',
    fingertrickEn: 'R U R′ U + Sledgehammer + R U2 R′.',
  },
  {
    id: 'oll-35',
    number: 35,
    code: 'OLL 35',
    nameVi: 'Con cá 3 (Fish Salad)',
    nameEn: 'Fish Salad (OLL 35)',
    category: 'fish',
    mainAlg: "R U2 R2 F R F' R U2 R'",
    triggers: "R U2 R2 (F R F') R U2 R'",
    recognitionVi: 'Hình con cá mở rộng có thêm 1 góc đối diện mũi cá.',
    recognitionEn: 'Fish shape with opposite corner oriented.',
    fingertrickVi: '9 bước R U2 R2 + Sledgehammer nửa sau F R F′ + R U2 R′!',
    fingertrickEn: 'Just 9 moves: R U2 R2 (F R F′) R U2 R′.',
  },
  {
    id: 'oll-37',
    number: 37,
    code: 'OLL 37',
    nameVi: 'Mounted Fish (Con cá gắn đuôi)',
    nameEn: 'Mounted Fish (OLL 37)',
    category: 'fish',
    mainAlg: "F R' F' R U R U' R'",
    triggers: "(F R' F' R) (U R U' R')",
    recognitionVi: 'Hình con cá gọn + khối 2 góc đối chéo.',
    recognitionEn: 'Hedgehog/Mounted fish pattern.',
    fingertrickVi: 'Hedgeslammer (F R′ F′ R) + Inverse Sexy (U R U′ R′) — đúng 8 bước!',
    fingertrickEn: '8 moves: Hedgeslammer (F R′ F′ R) + Inverse Sexy (U R U′ R′).',
  },

  // --- KNIGHT MOVE SHAPES (OLL 13, 14, 15, 16) ---
  {
    id: 'oll-13',
    number: 13,
    code: 'OLL 13',
    nameVi: 'Quân mã 1 (Gun Phải)',
    nameEn: 'Knight / Gun (OLL 13)',
    category: 'knight',
    mainAlg: expandWideAlgToURFDLB("F U R U' R2 F' R U R U' R'"),
    triggers: "F U R U' R2 F' R (U R U' R')",
    speedAlg: "F U R U' R2 F' R U R U' R'",
    recognitionVi: 'Đường chữ L lệch kiểu quân mã + đèn pha ở phía Trước.',
    recognitionEn: 'Knight L-shape with headlights on Front/Back.',
    fingertrickVi: 'F U R U′ R2 F′ R kết Inverse Sexy.',
    fingertrickEn: 'Smooth F U R U′ R2 F′ R into U R U′ R′.',
  },
  {
    id: 'oll-14',
    number: 14,
    code: 'OLL 14',
    nameVi: 'Quân mã 2 (Anti-Gun)',
    nameEn: 'Anti-Knight / Anti-Gun (OLL 14)',
    category: 'knight',
    mainAlg: "R' F R U R' F' R F U' F'",
    triggers: "(R' F R U R' F' R) (F U' F')",
    recognitionVi: 'Đối xứng của OLL 13: đầu quân mã lật ngược bên Phải.',
    recognitionEn: 'Mirror of OLL 13 knight pattern.',
    fingertrickVi: '10 bước cực nhanh: R′ F R U R′ F′ R + F U′ F′.',
    fingertrickEn: 'R′ F R U R′ F′ R (F U′ F′).',
  },
  {
    id: 'oll-15',
    number: 15,
    code: 'OLL 15',
    nameVi: 'Quân mã 3 (Squeeze Phải)',
    nameEn: 'Right Knight / Squeegee (OLL 15)',
    category: 'knight',
    mainAlg: expandWideAlgToURFDLB("r' U' r R' U' R U r' U r"),
    triggers: "(r' U' r) (R' U' R U) (r' U r)",
    speedAlg: "r' U' r R' U' R U r' U r",
    recognitionVi: 'Quân mã không có đèn pha: hai góc đối hướng nhau.',
    recognitionEn: 'Knight shape without headlights.',
    fingertrickVi: 'Bắt đầu r′ U′ r nối R′ U′ R U rồi r′ U r cực mượt!',
    fingertrickEn: 'Flows naturally with wide r′/r frames around R′ U′ R U.',
  },
  {
    id: 'oll-16',
    number: 16,
    code: 'OLL 16',
    nameVi: 'Quân mã 4 (Squeeze Trái)',
    nameEn: 'Left Knight / Squeegee (OLL 16)',
    category: 'knight',
    mainAlg: expandWideAlgToURFDLB("r U r' R U R' U' r U' r'"),
    triggers: "(r U r') (R U R' U') (r U' r')",
    speedAlg: "r U r' R U R' U' r U' r'",
    recognitionVi: 'Đối xứng Trước/Sau với OLL 15.',
    recognitionEn: 'Front/Back mirror of OLL 15.',
    fingertrickVi: 'r U r′ + Sexy Move + r U′ r′!',
    fingertrickEn: '(r U r′) + Sexy Move + (r U′ r′).',
  },

  // --- LIGHTNING BOLT SHAPES (OLL 7, 8, 11, 12, 39, 40) ---
  {
    id: 'oll-7',
    number: 7,
    code: 'OLL 7',
    nameVi: 'Tia sét nhỏ 1 (Fat Sune)',
    nameEn: 'Small Lightning 1 (Wide Sune)',
    category: 'lightning',
    mainAlg: expandWideAlgToURFDLB("r U R' U R U2 r'"),
    triggers: "r U R' U R U2 r'",
    speedAlg: "r U R' U R U2 r'",
    recognitionVi: 'Tia sét chéo nhỏ nối 1 góc Phải và 2 cạnh kề.',
    recognitionEn: 'Small lightning bolt solvable directly with Fat Sune.',
    fingertrickVi: '7 bước kinh điển: chỉ là Sune nhưng đổi R/R′ đầu-cuối thành r/r′!',
    fingertrickEn: 'Just Sune with wide r and r′ at the ends!',
  },
  {
    id: 'oll-8',
    number: 8,
    code: 'OLL 8',
    nameVi: 'Tia sét nhỏ 2 (Left Fat Sune)',
    nameEn: 'Small Lightning 2 (Reverse Fat Sune)',
    category: 'lightning',
    mainAlg: expandWideAlgToURFDLB("l' U' L U' L' U2 l"),
    triggers: "l' U' L U' L' U2 l",
    speedAlg: "r' U' R U' R' U2 r",
    recognitionVi: 'Đối xứng gương của OLL 7.',
    recognitionEn: 'Mirror of OLL 7 lightning bolt.',
    fingertrickVi: 'Dùng Fat Sune tay trái l′ U′ L U′ L′ U2 l (hoặc tay phải r′ U′ R U′ R′ U2 r).',
    fingertrickEn: 'Left wide Sune (l′ U′ L U′ L′ U2 l) or back-right r′ U′ R U′ R′ U2 r.',
  },
  {
    id: 'oll-11',
    number: 11,
    code: 'OLL 11',
    nameVi: 'Tia sét 3 (Downstairs)',
    nameEn: 'Downstairs Lightning (OLL 11)',
    category: 'lightning',
    mainAlg: expandWideAlgToURFDLB("r U R' U R' F R F' R U2 r'"),
    triggers: "(r U R' U) (R' F R F') R U2 r'",
    speedAlg: "r U R' U R' F R F' R U2 r'",
    recognitionVi: 'Tia sét rộng vắt qua góc Sau-Phải.',
    recognitionEn: 'Wide lightning bolt with Back-Right corner.',
    fingertrickVi: 'Tương tự OLL 10 nhưng mở-đóng bằng r / r′.',
    fingertrickEn: 'OLL 10 with wide r / r′ ends.',
  },
  {
    id: 'oll-12',
    number: 12,
    code: 'OLL 12',
    nameVi: 'Tia sét 4 (Upstairs)',
    nameEn: 'Upstairs Lightning (OLL 12)',
    category: 'lightning',
    mainAlg: "F R U R' U' F' U F R U R' U' F'",
    triggers: "(F R U R' U' F') U (F R U R' U' F')",
    speedAlg: "M' R' U' R U' R' U2 R U' R r'",
    recognitionVi: 'Tia sét mở sang Phải, đối xứng OLL 11.',
    recognitionEn: 'Upstairs lightning bolt, mirror of OLL 11.',
    fingertrickVi: 'Dễ thuộc nhất: 2 lần F Sexy F′ cách bởi U (hoặc bản M′ speedcube).',
    fingertrickEn: 'Two FRURUF triggers separated by U (or fast M′ R′ U′... r′).',
  },
  {
    id: 'oll-39',
    number: 39,
    code: 'OLL 39',
    nameVi: 'Tia sét lớn 1 (Fung)',
    nameEn: 'Big Lightning Left (OLL 39)',
    category: 'lightning',
    mainAlg: "L F' L' U' L U F U' L'",
    triggers: "(L F' L' U') (L U F U' L')",
    recognitionVi: 'Hình tia sét Z lớn gồm 5 ô Vàng chạy từ Trái sang Phải.',
    recognitionEn: '5-sticker big lightning bolt slanting Left.',
    fingertrickVi: '9 bước L F′ L′ U′ L U F U′ L′ không xoay khối.',
    fingertrickEn: '9-move rotationless L F′ L′ U′ L U F U′ L′.',
  },
  {
    id: 'oll-40',
    number: 40,
    code: 'OLL 40',
    nameVi: 'Tia sét lớn 2 (Anti-Fung)',
    nameEn: 'Big Lightning Right (OLL 40)',
    category: 'lightning',
    mainAlg: "R' F R U R' U' F' U R",
    triggers: "(R' F R U) (R' U' F' U R)",
    recognitionVi: 'Hình tia sét S lớn 5 ô Vàng đối xứng OLL 39.',
    recognitionEn: '5-sticker big lightning bolt mirroring OLL 39.',
    fingertrickVi: '9 bước tay phải cực mượt: R′ F R U R′ U′ F′ U R!',
    fingertrickEn: 'Clean 9-move right-hand trigger: R′ F R U R′ U′ F′ U R.',
  },

  // --- AWKWARD SHAPES (OLL 29, 30, 41, 42) ---
  {
    id: 'oll-29',
    number: 29,
    code: 'OLL 29',
    nameVi: 'Chữ Y lệch 1 (Awkward Phải)',
    nameEn: 'Awkward 29 (Spotted Chameleon)',
    category: 'awkward',
    mainAlg: "R U R' U' R U' R' F' U' F R U R'",
    triggers: "(R U R' U') R U' R' F' U' F (R U R')",
    recognitionVi: 'Hình bất đối xứng 5 ô: khối Vàng cạnh-góc + 1 góc chéo + 2 góc ngoài không đèn pha.',
    recognitionEn: 'Awkward 5-sticker shape without front headlights.',
    fingertrickVi: 'Bắt đầu Sexy Move rồi R U′ R′ F′ U′ F R U R′.',
    fingertrickEn: 'Sexy Move into R U′ R′ F′ U′ F R U R′.',
  },
  {
    id: 'oll-30',
    number: 30,
    code: 'OLL 30',
    nameVi: 'Chữ Y lệch 2 (Awkward Trái)',
    nameEn: 'Awkward 30 (Anti-Spotted)',
    category: 'awkward',
    mainAlg: expandWideAlgToURFDLB("F R' F R2 U' R' U' R U R' F2"),
    triggers: "F R' F R2 U' R' U' R U R' F2",
    speedAlg: "F U R U2 R' U' R U2 R' U' F'",
    recognitionVi: 'Đối xứng gương của OLL 29.',
    recognitionEn: 'Mirror of OLL 29 awkward shape.',
    fingertrickVi: 'F R′ F R2 U′ R′ U′ R U R′ F2 rất gọn trên 11 bước.',
    fingertrickEn: 'Crisp 11-move alg with F2 finish.',
  },
  {
    id: 'oll-41',
    number: 41,
    code: 'OLL 41',
    nameVi: 'Awkward 41 (Đèn pha Sau)',
    nameEn: 'Awkward 41 (Dalmatian)',
    category: 'awkward',
    mainAlg: "R U R' U R U2 R' F R U R' U' F'",
    triggers: "(R U R' U R U2 R') (F R U R' U' F')",
    recognitionVi: 'Hình chữ Y lệch kèm 1 cặp đèn pha dễ thấy ở mặt bên.',
    recognitionEn: 'Awkward 5-sticker shape with side headlights.',
    fingertrickVi: 'Combo huyền thoại dễ thuộc nhất: Sune + FRURUF!',
    fingertrickEn: 'Super easy combo: Sune + F (R U R′ U′) F′!',
  },
  {
    id: 'oll-42',
    number: 42,
    code: 'OLL 42',
    nameVi: 'Awkward 42 (Anti-Dalmatian)',
    nameEn: 'Awkward 42 (Anti-Dalmatian)',
    category: 'awkward',
    mainAlg: "R' U' R U' R' U2 R F R U R' U' F'",
    triggers: "(R' U' R U' R' U2 R) (F R U R' U' F')",
    recognitionVi: 'Đối xứng của OLL 41 với đèn pha ở phía đối diện.',
    recognitionEn: 'Mirror of OLL 41 with headlights on opposite side.',
    fingertrickVi: 'Back-Sune + FRURUF — ghép 2 công thức cơ bản là xong!',
    fingertrickEn: 'Back Anti-Sune + F (R U R′ U′) F′.',
  },

  // --- CORNERS ORIENTED (All 4 corners Yellow, only 2 edges flipped: OLL 28, 57) ---
  {
    id: 'oll-28',
    number: 28,
    code: 'OLL 28',
    nameVi: 'Mũi tên (Lật 2 cạnh kề)',
    nameEn: 'Stealth / Arrowhead (2 Adj Edges)',
    category: 'edges',
    mainAlg: expandWideAlgToURFDLB("r U R' U' M U R U' R'"),
    triggers: "(r U R' U') M (U R U' R')",
    speedAlg: "r U R' U' M U R U' R'",
    recognitionVi: 'Cả 4 góc đều Vàng + 2 cạnh kề nhau chưa lật (hình mũi tên Stealth).',
    recognitionEn: 'All 4 corners Yellow + 2 adjacent edges unoriented.',
    fingertrickVi: '9 bước thần tốc: r U R′ U′ + đẩy M + U R U′ R′.',
    fingertrickEn: 'Fastest edge-flip OLL: r U R′ U′ M U R U′ R′.',
  },
  {
    id: 'oll-57',
    number: 57,
    code: 'OLL 57',
    nameVi: 'Chữ H (Lật 2 cạnh đối)',
    nameEn: 'Mummy / H-Edges (2 Opp Edges)',
    category: 'edges',
    mainAlg: expandWideAlgToURFDLB("R U R' U' M' U R U' r'"),
    triggers: "(R U R' U') M' (U R U' r')",
    speedAlg: "R U R' U' M' U R U' r'",
    recognitionVi: 'Cả 4 góc đều Vàng + 2 cạnh đối diện (Trước & Sau) chưa lật — tạo hình chữ H.',
    recognitionEn: 'All 4 corners Yellow + 2 opposite edges (Front & Back) unoriented.',
    fingertrickVi: 'Sexy Move + M′ flick + U R U′ r′!',
    fingertrickEn: 'Sexy Move + M′ flick + U R U′ r′.',
  },
];

// ============================================================================
// ALL 21 PLL CASES
// ============================================================================
export const PLL_CASES: readonly PllCase[] = [
  // --- EDGES ONLY (4) ---
  {
    id: 'pll-ua',
    code: 'Ua',
    nameVi: 'Ua-Perm (3 cạnh ngược KĐH)',
    nameEn: 'Ua-Perm (CCW Edge 3-Cycle)',
    category: 'edges',
    isTwoLook: true,
    probability: '1/18',
    mainAlg: "R U' R U R U R U' R' U' R2",
    triggers: "(R U' R U) (R U R U') R' U' R2",
    speedAlg: "M2 U M U2 M' U M2",
    recognitionVi: '4 góc đã đúng vị trí; thanh 3 màu hoàn chỉnh ở Sau (B), 3 cạnh còn lại xoay ngược KĐH.',
    recognitionEn: 'Solved corners + solid 3-bar in Back; front-left-right edges cycle CCW.',
    fingertrickVi: 'Bản R-U dùng toàn mặt Phải-Trên hoặc bản M2 U M U2 M′ U M2.',
    fingertrickEn: 'Pure 2-gen R-U or fast M2 U M U2 M′ U M2.',
  },
  {
    id: 'pll-ub',
    code: 'Ub',
    nameVi: 'Ub-Perm (3 cạnh thuận KĐH)',
    nameEn: 'Ub-Perm (CW Edge 3-Cycle)',
    category: 'edges',
    isTwoLook: true,
    probability: '1/18',
    mainAlg: "R2 U R U R' U' R' U' R' U R'",
    triggers: "R2 U (R U R' U') R' U' R' U R'",
    speedAlg: "M2 U' M U2 M' U' M2",
    recognitionVi: 'Thanh 3 màu hoàn chỉnh ở Sau (B), 3 cạnh Trước-Trái-Phải xoay thuận KĐH.',
    recognitionEn: 'Solved corners + solid 3-bar in Back; 3 edges cycle CW.',
    fingertrickVi: '2-gen R-U hoặc M2 U′ M U2 M′ U′ M2.',
    fingertrickEn: 'Pure R-U 2-gen or M2 U′ M U2 M′ U′ M2.',
  },
  {
    id: 'pll-h',
    code: 'H',
    nameVi: 'H-Perm (Đổi chéo 2 cặp cạnh đối)',
    nameEn: 'H-Perm (Opposite Edges)',
    category: 'edges',
    isTwoLook: true,
    probability: '1/72',
    mainAlg: "R2 U2 R U2 R2 U2 R2 U2 R U2 R2",
    triggers: "R2 U2 R U2 R2 U2 R2 U2 R U2 R2",
    speedAlg: "M2 U M2 U2 M2 U M2",
    recognitionVi: 'Mỗi mặt bên đều có 2 góc cùng màu kẹp viên cạnh màu ĐỐI DIỆN ở giữa.',
    recognitionEn: 'Every side shows headlights sandwiching the opposite-colored edge.',
    fingertrickVi: 'Bản speedcube M2 U M2 U2 M2 U M2 giữ nguyên M2 bằng ngón nhẫn/giữa.',
    fingertrickEn: 'M2 U M2 U2 M2 U M2 runs cleanly at 0.5s with alternating flicks.',
  },
  {
    id: 'pll-z',
    code: 'Z',
    nameVi: 'Z-Perm (Đổi 2 cặp cạnh kề)',
    nameEn: 'Z-Perm (Adjacent Edges)',
    category: 'edges',
    isTwoLook: true,
    probability: '1/36',
    mainAlg: "R' U' R U' R U R U' R' U R U R2 U' R'",
    triggers: "(R' U' R U') (R U R U') R' U R U R2 U' R'",
    speedAlg: "M' U M2 U M2 U M' U2 M2",
    recognitionVi: 'Không có thanh 3 màu; các cặp cạnh đổi chéo kề nhau (Trước↔Phải và Trái↔Sau).',
    recognitionEn: 'Swaps two adjacent edge pairs (Front↔Right and Left↔Back).',
    fingertrickVi: 'Bản 2-gen R-U thuần hoặc bản M-slice M′ U M2 U M2 U M′ U2 M2.',
    fingertrickEn: '2-gen R-U or M′ U M2 U M2 U M′ U2 M2.',
  },

  // --- ADJACENT CORNER SWAPS (8) ---
  {
    id: 'pll-t',
    code: 'T',
    nameVi: 'T-Perm (Đổi góc phải + cạnh ngang)',
    nameEn: 'T-Perm',
    category: 'adj',
    isTwoLook: true,
    probability: '1/18',
    mainAlg: "R U R' U' R' F R2 U' R' U' R U R' F'",
    triggers: "(R U R' U') R' F R2 (U' R' U') (R U R' F')",
    recognitionVi: '1 cặp đèn pha bên Trái (L) + 2 block 2×1 kề nhau ở Trước và Sau gắn với đèn pha.',
    recognitionEn: 'Headlights on Left + adjacent 2×1 blocks on Front and Back.',
    fingertrickVi: 'Công thức chuẩn mực nhất PLL — dùng làm bước đổi góc kề trong 2-Look PLL.',
    fingertrickEn: 'Gold-standard corner-edge swap; cornerstone of 2-Look PLL.',
  },
  {
    id: 'pll-jb',
    code: 'Jb',
    nameVi: 'Jb-Perm (Thanh 3 màu Trái)',
    nameEn: 'Jb-Perm',
    category: 'adj',
    probability: '1/18',
    mainAlg: "R U R' F' R U R' U' R' F R2 U' R' U'",
    triggers: "(R U R' F') (R U R' U') R' F R2 U' R' U'",
    recognitionVi: 'Thanh 3 màu hoàn chỉnh ở bên Trái (L), góc & cạnh bên Phải đổi chéo kề.',
    recognitionEn: 'Solid 3-bar on Left; swaps Right two corners and Right-Front edges.',
    fingertrickVi: 'Chính là T-Perm dịch pha 4 bước! Thao tác cực nhanh không nghỉ tay.',
    fingertrickEn: 'Cyclic shift of T-Perm — arguably the fastest single PLL case!',
  },
  {
    id: 'pll-ja',
    code: 'Ja',
    nameVi: 'Ja-Perm (Thanh 3 màu Sau)',
    nameEn: 'Ja-Perm',
    category: 'adj',
    probability: '1/18',
    mainAlg: "L' U' L F L' U' L U L F' L2 U L U",
    triggers: "(L' U' L F) (L' U' L U) L F' L2 U L U",
    altAlgs: ["R' U L' U2 R U' R' U2 R L U'"],
    recognitionVi: 'Thanh 3 màu hoàn chỉnh ở bên Trái/Sau; đối xứng gương với Jb-Perm.',
    recognitionEn: 'Mirror of Jb-Perm with 3-bar and opposing corner-edge swap.',
    fingertrickVi: 'Tay trái hệt Jb hoặc dùng bản R-L-U R′ U L′ U2 R U′ R′ U2 R L U′.',
    fingertrickEn: 'Left-hand Jb mirror or clean R′ U L′ U2 R U′ R′ U2 R L U′.',
  },
  {
    id: 'pll-f',
    code: 'F',
    nameVi: 'F-Perm (Thanh 3 màu + T ngược)',
    nameEn: 'F-Perm',
    category: 'adj',
    probability: '1/18',
    mainAlg: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R",
    triggers: "(R' U' F') (R U R' U' R' F R2 U' R' U' R U R') U R",
    recognitionVi: '1 thanh 3 màu duy nhất bên Trái (L) nhưng các mặt còn lại KHÔNG có block nào.',
    recognitionEn: 'Only one 3-bar on Left with opposite-colored stickers elsewhere (no blocks).',
    fingertrickVi: 'Chính là R′ U′ F′ rồi chạy nguyên T-Perm (bỏ F′ cuối, thay bằng U R)!',
    fingertrickEn: 'Setup R′ U′ F′ straight into T-Perm canceling cleanly into U R.',
  },
  {
    id: 'pll-aa',
    code: 'Aa',
    nameVi: 'Aa-Perm (3 góc xuôi + block 2×2)',
    nameEn: 'Aa-Perm (CW Corners)',
    category: 'adj',
    probability: '1/18',
    mainAlg: expandWideAlgToURFDLB("x R' U R' D2 R U' R' D2 R2 x'"),
    triggers: "(R' F R' B2) (R F' R' B2) R2",
    speedAlg: "x R' U R' D2 R U' R' D2 R2 x'",
    recognitionVi: '1 khối 2×1+cạnh (block 2×2 góc Trước-Trái) + đèn pha ở mặt Sau (B).',
    recognitionEn: '2×2 solved block at Front-Left + headlights in Back.',
    fingertrickVi: 'Bản tốc độ cao nghiêng khối x rồi dùng D2 flick ngón áp út/giữa.',
    fingertrickEn: 'Speedcube x R′ U R′ D2 R U′ R′ D2 R2 x′ with double D2 flicks.',
  },
  {
    id: 'pll-ab',
    code: 'Ab',
    nameVi: 'Ab-Perm (3 góc ngược + block 2×2)',
    nameEn: 'Ab-Perm (CCW Corners)',
    category: 'adj',
    probability: '1/18',
    mainAlg: expandWideAlgToURFDLB("x R2 D2 R U R' D2 R U' R x'"),
    triggers: "R2 B2 (R F R' B2) R F' R",
    speedAlg: "x R2 D2 R U R' D2 R U' R x'",
    recognitionVi: '1 khối block ở Sau-Trái + đèn pha bên Phải (R) — ngược chiều của Aa-Perm.',
    recognitionEn: 'Inverse of Aa-Perm: cycles 3 corners in opposite direction.',
    fingertrickVi: 'Nghịch đảo Aa-Perm: x R2 D2 R U R′ D2 R U′ R x′.',
    fingertrickEn: 'Exact inverse of Aa-Perm: x R2 D2 R U R′ D2 R U′ R x′.',
  },
  {
    id: 'pll-ra',
    code: 'Ra',
    nameVi: 'Ra-Perm (Đèn pha Trái + Block Trước)',
    nameEn: 'Ra-Perm',
    category: 'adj',
    probability: '1/18',
    mainAlg: "R U' R' U' R U R D R' U' R D' R' U2 R' U'",
    triggers: "(R U' R' U') R U R D (R' U' R D') R' U2 R' U'",
    recognitionVi: 'Đèn pha ở Trái (L) + block 2×1 nằm ở mặt Trước (kề phải đèn pha).',
    recognitionEn: 'Headlights on Left + 2×1 block on Front-Right.',
    fingertrickVi: 'Bản RUD cực mượt: ngón nhẫn trái đẩy D / D′ không cần F move.',
    fingertrickEn: 'Modern RUD Ra-Perm with zero F/B turns.',
  },
  {
    id: 'pll-rb',
    code: 'Rb',
    nameVi: 'Rb-Perm (Đèn pha Sau + Block Phải)',
    nameEn: 'Rb-Perm',
    category: 'adj',
    probability: '1/18',
    mainAlg: "R' U2 R U2 R' F R U R' U' R' F' R2 U'",
    triggers: "(R' U2 R U2) R' F (R U R' U') R' F' R2 U'",
    recognitionVi: 'Đèn pha ở Sau (B) + block 2×1 nằm ở mặt Phải (kề dưới đèn pha).',
    recognitionEn: 'Headlights in Back + 2×1 block on Right.',
    fingertrickVi: 'R′ U2 R U2 rồi R′ F Sexy R′ F′ R2 U′.',
    fingertrickEn: 'Fast RUF Rb-Perm: R′ U2 R U2 R′ F Sexy R′ F′ R2 U′.',
  },

  // --- DIAGONAL CORNER SWAPS (5) ---
  {
    id: 'pll-y',
    code: 'Y',
    nameVi: 'Y-Perm (Đổi chéo góc + 2 block 2×1)',
    nameEn: 'Y-Perm',
    category: 'diag',
    isTwoLook: true,
    probability: '1/18',
    mainAlg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    triggers: "(F R U' R' U' R U R' F') (R U R' U' R' F R F')",
    recognitionVi: 'Không có đèn pha; có 2 block 2×1 ôm lấy góc Trước-Trái (ở Trước và Trái).',
    recognitionEn: 'No headlights; two 2×1 blocks flank the Front-Left corner.',
    fingertrickVi: 'Khớp giữa 2 OLL là OLL 37 + OLL 33! Công thức chính cho góc chéo 2-Look.',
    fingertrickEn: 'Combines OLL 37 + OLL 33 — standard 2-Look diagonal corner swap.',
  },
  {
    id: 'pll-v',
    code: 'V',
    nameVi: 'V-Perm (Khối 2×2 Trước-Trái, không đèn pha)',
    nameEn: 'V-Perm',
    category: 'diag',
    probability: '1/18',
    mainAlg: "R' U R' U' R D' R' D R' U D' R2 U' R2 D R2",
    triggers: "(R' U R' U') R D' R' D R' (U D') R2 U' R2 D R2",
    recognitionVi: 'Khối 2×2 (2 block nối góc Trước-Trái) nhưng KHÔNG có bất kỳ đèn pha nào.',
    recognitionEn: '2×2 block at Front-Left with zero headlights anywhere.',
    fingertrickVi: 'Bản RUD hiện đại (không xoay cube y/z) thay thế bản z D′ cũ!',
    fingertrickEn: 'Modern rotationless RUD V-Perm avoiding awkward z rotations.',
  },
  {
    id: 'pll-e',
    code: 'E',
    nameVi: 'E-Perm (Đổi 2 cặp góc đối xứng, không block)',
    nameEn: 'E-Perm',
    category: 'diag',
    probability: '1/36',
    mainAlg: expandWideAlgToURFDLB("x' R U' R' D R U R' D' R U R' D R U' R' D' x"),
    triggers: "(R F' R' B) (R F R' B') (R F R' B) (R F' R' B')",
    speedAlg: "x' (R U' R' D) (R U R' D') (R U R' D) (R U' R' D') x",
    recognitionVi: 'Không đèn pha, không block 2×1; 4 cạnh đã khớp nhưng 4 góc đổi chéo từng cặp.',
    recognitionEn: 'No headlights, no 2×1 blocks; swaps Front-Left↔Back-Left & Front-Right↔Back-Right.',
    fingertrickVi: 'Bản speedcube nghiêng x′ dùng 4 cụm commutator xen kẽ D và D′.',
    fingertrickEn: 'Execute as x′ (R U′ R′ D) (R U R′ D′) (R U R′ D) (R U′ R′ D′) x.',
  },
  {
    id: 'pll-na',
    code: 'Na',
    nameVi: 'Na-Perm (2 cặp block trượt sang phải)',
    nameEn: 'Na-Perm',
    category: 'diag',
    probability: '1/72',
    mainAlg: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
    triggers: "(R U R' U) [Jb-Perm] (U' R U' R')",
    recognitionVi: 'Mỗi mặt bên có 1 block 2×1 nằm ở BÊN PHẢI; 2 cặp góc cạnh đổi chéo hoàn toàn.',
    recognitionEn: 'Every side has a 2×1 block on the right; swaps diagonal corners and edges.',
    fingertrickVi: 'Setup R U R′ U rồi làm nguyên Jb-Perm xong trả U′ R U′ R′ (hủy R2 thành U2)!',
    fingertrickEn: 'R U R′ U setup into Jb-Perm then undo U2 R U′ R′.',
  },
  {
    id: 'pll-nb',
    code: 'Nb',
    nameVi: 'Nb-Perm (2 cặp block trượt sang trái)',
    nameEn: 'Nb-Perm',
    category: 'diag',
    probability: '1/72',
    mainAlg: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
    triggers: "(R' U R U' R') F' U' F (R U R' F R' F') R U' R",
    recognitionVi: 'Mỗi mặt bên có 1 block 2×1 nằm ở BÊN TRÁI (gương của Na-Perm).',
    recognitionEn: 'Every side has a 2×1 block on the left (mirror of Na-Perm).',
    fingertrickVi: 'Bản R-U-F thuần không cần dùng D/L chậm.',
    fingertrickEn: 'Pure R-U-F Nb-Perm — smooth without awkward L2 turns.',
  },

  // --- G-PERMS (4) ---
  {
    id: 'pll-ga',
    code: 'Ga',
    nameVi: 'Ga-Perm (Đèn pha Trái + Block Trước-Phải)',
    nameEn: 'Ga-Perm',
    category: 'g',
    probability: '1/18',
    mainAlg: "R2 U R' U R' U' R U' R2 D U' R' U R D'",
    triggers: "R2 U (R' U R' U' R) U' R2 (D U') (R' U R) D'",
    recognitionVi: 'Đèn pha ở Trái (L) + block 2×1 nằm ở cạnh Trước-Phải (F).',
    recognitionEn: 'Headlights on Left + 2×1 block at Front-Right.',
    fingertrickVi: 'Bản RUD R2 u R′ U... (thực hiện D và U′ cùng lúc bằng hai tay).',
    fingertrickEn: 'Modern RUD Ga-Perm: execute D and U′ simultaneously!',
  },
  {
    id: 'pll-gb',
    code: 'Gb',
    nameVi: 'Gb-Perm (Đèn pha Trái + Block Sau-Phải)',
    nameEn: 'Gb-Perm',
    category: 'g',
    probability: '1/18',
    mainAlg: "R' U' R U D' R2 U R' U R U' R U' R2 D",
    triggers: "(R' U' R) (U D') R2 U R' U R U' R U' R2 D",
    recognitionVi: 'Đèn pha ở Trái (L) + block 2×1 nằm ở cạnh Phải-Sau (R).',
    recognitionEn: 'Headlights on Left + 2×1 block at Right-Back.',
    fingertrickVi: 'Ngược lại của Ga-Perm — ghép U D′ đồng thời ở bước 4.',
    fingertrickEn: 'Inverse of Ga-Perm; double-flick (U D′) simultaneously.',
  },
  {
    id: 'pll-gc',
    code: 'Gc',
    nameVi: 'Gc-Perm (Đèn pha Trái + Block Sau-Trái)',
    nameEn: 'Gc-Perm',
    category: 'g',
    probability: '1/18',
    mainAlg: "R2 U' R U' R U R' U R2 D' U R U' R' D",
    triggers: "R2 U' (R U' R U R') U R2 (D' U) (R U' R') D",
    recognitionVi: 'Đèn pha ở Trái (L) + block 2×1 nằm ở mặt Sau bên Phải (B).',
    recognitionEn: 'Headlights on Left + 2×1 block in Back-Right.',
    fingertrickVi: 'RUD Gc-Perm — phối hợp (D′ U) đồng thời cực nhanh.',
    fingertrickEn: 'Clean RUD Gc-Perm with simultaneous (D′ U).',
  },
  {
    id: 'pll-gd',
    code: 'Gd',
    nameVi: 'Gd-Perm (Đèn pha Trái + Block Trước-Trái)',
    nameEn: 'Gd-Perm',
    category: 'g',
    probability: '1/18',
    mainAlg: "R U R' U' D R2 U' R U' R' U R' U R2 D'",
    triggers: "(R U R') (U' D) R2 U' R U' R' U R' U R2 D'",
    recognitionVi: 'Đèn pha ở Trái (L) + block 2×1 nằm ở mặt Phải phía Trước (R).',
    recognitionEn: 'Headlights on Left + 2×1 block at Right-Front.',
    fingertrickVi: 'Nghịch đảo Gc-Perm: chạy (R U R′) + (U′ D) rồi R2 U′...',
    fingertrickEn: 'Inverse of Gc-Perm with simultaneous (U′ D).',
  },
];
