import {
  CENTER_INDICES,
  COLOR_META,
  CORNER_FACELETS,
  CubeState,
  EDGE_FACELETS,
  FACE_NORMALS,
  FACE_ORDER,
  FaceName,
  OPPOSITE_COLOR,
  SOLID_COLORS,
  SolidColor,
  StickerColor,
  Vec3,
  getColorCounts,
} from './cubeModel';

export type ValidationErrorCode =
  | 'INCOMPLETE'
  | 'COLOR_COUNT'
  | 'INVALID_CENTERS'
  | 'INVALID_PIECES'
  | 'CORNER_TWIST'
  | 'EDGE_FLIP'
  | 'PARITY';

export interface ValidationIssue {
  code: ValidationErrorCode;
  title: string;
  detail: string;
  highlightedIndices: number[];
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  highlightedIndices: number[];
}

const SOLVED_CORNER_FACES: readonly (readonly [FaceName, FaceName, FaceName])[] = [
  ['U', 'R', 'F'], // URF
  ['U', 'F', 'L'], // UFL
  ['U', 'L', 'B'], // ULB
  ['U', 'B', 'R'], // UBR
  ['D', 'F', 'R'], // DFR
  ['D', 'L', 'F'], // DLF
  ['D', 'B', 'L'], // DBL
  ['D', 'R', 'B'], // DRB
];

const SOLVED_EDGE_FACES: readonly (readonly [FaceName, FaceName])[] = [
  ['U', 'R'],
  ['U', 'F'],
  ['U', 'L'],
  ['U', 'B'],
  ['D', 'R'],
  ['D', 'F'],
  ['D', 'L'],
  ['D', 'B'],
  ['F', 'R'],
  ['F', 'L'],
  ['B', 'R'],
  ['B', 'L'],
];

const STANDARD_COLOR_NORMAL: Record<SolidColor, Vec3> = {
  W: FACE_NORMALS.U,
  R: FACE_NORMALS.R,
  G: FACE_NORMALS.F,
  Y: FACE_NORMALS.D,
  O: FACE_NORMALS.L,
  B: FACE_NORMALS.B,
};

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vecEq(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function negVec(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}

/**
 * Compute parity (0 = even, 1 = odd) of a permutation array [0..n-1].
 */
function getPermutationParity(perm: number[]): number {
  const visited = new Array<boolean>(perm.length).fill(false);
  let parity = 0;
  for (let i = 0; i < perm.length; i++) {
    if (visited[i]) continue;
    let cycleLen = 0;
    let cur = i;
    while (!visited[cur]) {
      visited[cur] = true;
      cur = perm[cur];
      cycleLen++;
    }
    if (cycleLen > 1) {
      parity ^= (cycleLen - 1) & 1;
    }
  }
  return parity;
}

function deduplicate(arr: number[]): number[] {
  return Array.from(new Set(arr));
}

export function validateCube(state: CubeState, lang: 'vi' | 'en' = 'vi'): ValidationResult {
  const issues: ValidationIssue[] = [];
  const counts = getColorCounts(state);
  const colorName = (c: StickerColor) => (lang === 'en' ? COLOR_META[c].nameEn : COLOR_META[c].nameVi);

  // 1. Check unpainted stickers
  if (counts.X > 0) {
    const emptyIndices: number[] = [];
    for (let i = 0; i < 54; i++) {
      if (state[i] === 'X') emptyIndices.push(i);
    }
    const overColors = SOLID_COLORS.filter((c) => counts[c] > 9);
    const extraNote =
      overColors.length > 0
        ? lang === 'en'
          ? ` Also, colors exceeding 9 stickers: ${overColors
              .map((c) => `${colorName(c)} (${counts[c]}/9)`)
              .join(', ')}.`
          : ` Đồng thời có màu vượt quá 9 ô: ${overColors
              .map((c) => `${colorName(c)} (${counts[c]}/9)`)
              .join(', ')}.`
        : '';

    issues.push({
      code: 'INCOMPLETE',
      title:
        lang === 'en'
          ? `Incomplete coloring (${54 - counts.X}/54 stickers)`
          : `Chưa tô đủ màu (${54 - counts.X}/54 ô)`,
      detail:
        lang === 'en'
          ? `There are ${counts.X} gray unpainted stickers remaining.${extraNote}`
          : `Còn ${counts.X} ô trống màu xám chưa được chọn màu.${extraNote}`,
      highlightedIndices: emptyIndices,
    });
    return {
      valid: false,
      issues,
      highlightedIndices: emptyIndices,
    };
  }

  // 2. Check color counts (must be 9 each)
  const missing: string[] = [];
  const excess: string[] = [];
  const excessColorSet = new Set<StickerColor>();

  for (const c of SOLID_COLORS) {
    const diff = counts[c] - 9;
    if (diff < 0) {
      missing.push(
        lang === 'en'
          ? `missing ${-diff} ${colorName(c)} (${counts[c]}/9)`
          : `thiếu ${-diff} ô ${colorName(c)} (${counts[c]}/9)`,
      );
    } else if (diff > 0) {
      excess.push(
        lang === 'en'
          ? `extra ${diff} ${colorName(c)} (${counts[c]}/9)`
          : `thừa ${diff} ô ${colorName(c)} (${counts[c]}/9)`,
      );
      excessColorSet.add(c);
    }
  }

  if (missing.length > 0 || excess.length > 0) {
    const highlighted: number[] = [];
    for (let i = 0; i < 54; i++) {
      if (i % 9 !== 4 && excessColorSet.has(state[i])) {
        highlighted.push(i);
      }
    }
    const parts = [...missing, ...excess];
    issues.push({
      code: 'COLOR_COUNT',
      title:
        lang === 'en'
          ? 'Invalid sticker count per color (must be 9 each)'
          : 'Số lượng mỗi màu không hợp lệ (cần đúng 9 ô/màu)',
      detail: lang === 'en' ? `Found: ${parts.join(', ')}.` : `Phát hiện ${parts.join(', ')}.`,
      highlightedIndices: highlighted,
    });
    return {
      valid: false,
      issues,
      highlightedIndices: highlighted,
    };
  }

  // 3. Check 6 center stickers
  const centerColors = FACE_ORDER.map((face) => state[CENTER_INDICES[face]] as SolidColor);
  const uniqueCenters = new Set(centerColors);
  if (uniqueCenters.size !== 6) {
    const seen = new Map<SolidColor, number[]>();
    FACE_ORDER.forEach((face) => {
      const idx = CENTER_INDICES[face];
      const col = state[idx] as SolidColor;
      const list = seen.get(col) ?? [];
      list.push(idx);
      seen.set(col, list);
    });
    const dupCenterIndices: number[] = [];
    for (const indices of seen.values()) {
      if (indices.length > 1) dupCenterIndices.push(...indices);
    }
    issues.push({
      code: 'INVALID_CENTERS',
      title:
        lang === 'en'
          ? 'All 6 centers must have 6 distinct colors'
          : '6 ô tâm phải có 6 màu khác nhau',
      detail:
        lang === 'en'
          ? 'Multiple faces share the same center color. Keep the 6 centers fixed to standard colors.'
          : 'Có các mặt đang dùng chung màu tâm. Hãy giữ 6 tâm cố định theo chuẩn khối Rubik.',
      highlightedIndices: dupCenterIndices,
    });
    return {
      valid: false,
      issues,
      highlightedIndices: dupCenterIndices,
    };
  }

  // Check opposite center pairs & chirality against standard Western scheme
  const cU = state[CENTER_INDICES.U] as SolidColor;
  const cR = state[CENTER_INDICES.R] as SolidColor;
  const cF = state[CENTER_INDICES.F] as SolidColor;
  const cD = state[CENTER_INDICES.D] as SolidColor;
  const cL = state[CENTER_INDICES.L] as SolidColor;
  const cB = state[CENTER_INDICES.B] as SolidColor;

  const badCenters: number[] = [];
  if (OPPOSITE_COLOR[cU] !== cD) badCenters.push(CENTER_INDICES.U, CENTER_INDICES.D);
  if (OPPOSITE_COLOR[cR] !== cL) badCenters.push(CENTER_INDICES.R, CENTER_INDICES.L);
  if (OPPOSITE_COLOR[cF] !== cB) badCenters.push(CENTER_INDICES.F, CENTER_INDICES.B);

  if (badCenters.length > 0) {
    const highlighted = deduplicate(badCenters);
    issues.push({
      code: 'INVALID_CENTERS',
      title:
        lang === 'en'
          ? 'Invalid opposite center pairs'
          : 'Các cặp màu tâm đối diện không hợp lệ',
      detail:
        lang === 'en'
          ? 'Standard cube opposites: White–Yellow, Green–Blue, Red–Orange. Check your center stickers.'
          : 'Trên Rubik chuẩn: Trắng đối Vàng, Xanh lá đối Xanh dương, Đỏ đối Cam. Hãy kiểm tra lại các ô tâm.',
      highlightedIndices: highlighted,
    });
    return {
      valid: false,
      issues,
      highlightedIndices: highlighted,
    };
  }

  const vU = STANDARD_COLOR_NORMAL[cU];
  const vF = STANDARD_COLOR_NORMAL[cF];
  const vR = STANDARD_COLOR_NORMAL[cR];
  if (!vecEq(cross(vU, vF), vR)) {
    const highlighted = [CENTER_INDICES.U, CENTER_INDICES.F, CENTER_INDICES.R];
    issues.push({
      code: 'INVALID_CENTERS',
      title:
        lang === 'en'
          ? 'U – F – R center orientation is mirrored'
          : 'Thứ tự 3 mặt tâm U - F - R bị ngược chiều',
      detail:
        lang === 'en'
          ? 'For example, with White on U and Green on F, Right (R) must be Red (not Orange).'
          : 'Ví dụ khi Trắng ở trên (U) và Xanh lá ở trước (F), mặt Phải (R) bắt buộc phải là màu Đỏ (không thể là Cam).',
      highlightedIndices: highlighted,
    });
    return {
      valid: false,
      issues,
      highlightedIndices: highlighted,
    };
  }

  // Build color -> canonical face mapping based on actual centers
  const colorToFace = new Map<SolidColor, FaceName>();
  FACE_ORDER.forEach((face) => {
    colorToFace.set(state[CENTER_INDICES[face]] as SolidColor, face);
  });

  // 4. Validate all 8 corners
  const cornerPerm = new Array<number>(8);
  const cornerTwists = new Array<number>(8);
  const seenCorners = new Map<number, number[]>();
  const badCornerIndices: number[] = [];
  const mirroredCornerIndices: number[] = [];

  for (let i = 0; i < 8; i++) {
    const [i0, i1, i2] = CORNER_FACELETS[i];
    const f0 = colorToFace.get(state[i0] as SolidColor)!;
    const f1 = colorToFace.get(state[i1] as SolidColor)!;
    const f2 = colorToFace.get(state[i2] as SolidColor)!;

    let matchedId = -1;
    let twist = -1;

    for (let j = 0; j < 8; j++) {
      const [s0, s1, s2] = SOLVED_CORNER_FACES[j];
      const setA = new Set([f0, f1, f2]);
      if (setA.size === 3 && setA.has(s0) && setA.has(s1) && setA.has(s2)) {
        matchedId = j;
        if (f0 === s0 && f1 === s1 && f2 === s2) twist = 0;
        else if (f0 === s2 && f1 === s0 && f2 === s1) twist = 1;
        else if (f0 === s1 && f1 === s2 && f2 === s0) twist = 2;
        else twist = -2; // Same 3 colors, reversed cyclic order!
        break;
      }
    }

    if (matchedId === -1) {
      badCornerIndices.push(i0, i1, i2);
    } else if (twist === -2) {
      mirroredCornerIndices.push(i0, i1, i2);
    } else {
      cornerPerm[i] = matchedId;
      cornerTwists[i] = twist;
      const list = seenCorners.get(matchedId) ?? [];
      list.push(i0, i1, i2);
      seenCorners.set(matchedId, list);
    }
  }

  for (const list of seenCorners.values()) {
    if (list.length > 3) {
      badCornerIndices.push(...list);
    }
  }

  // 5. Validate all 12 edges
  const edgePerm = new Array<number>(12);
  const edgeFlips = new Array<number>(12);
  const seenEdges = new Map<number, number[]>();
  const badEdgeIndices: number[] = [];

  for (let i = 0; i < 12; i++) {
    const [i0, i1] = EDGE_FACELETS[i];
    const f0 = colorToFace.get(state[i0] as SolidColor)!;
    const f1 = colorToFace.get(state[i1] as SolidColor)!;

    let matchedId = -1;
    let flip = -1;

    for (let j = 0; j < 12; j++) {
      const [e0, e1] = SOLVED_EDGE_FACES[j];
      if (f0 === e0 && f1 === e1) {
        matchedId = j;
        flip = 0;
        break;
      }
      if (f0 === e1 && f1 === e0) {
        matchedId = j;
        flip = 1;
        break;
      }
    }

    if (matchedId === -1) {
      badEdgeIndices.push(i0, i1);
    } else {
      edgePerm[i] = matchedId;
      edgeFlips[i] = flip;
      const list = seenEdges.get(matchedId) ?? [];
      list.push(i0, i1);
      seenEdges.set(matchedId, list);
    }
  }

  for (const list of seenEdges.values()) {
    if (list.length > 2) {
      badEdgeIndices.push(...list);
    }
  }

  if (badCornerIndices.length > 0 || mirroredCornerIndices.length > 0 || badEdgeIndices.length > 0) {
    const highlighted = deduplicate([
      ...badCornerIndices,
      ...mirroredCornerIndices,
      ...badEdgeIndices,
    ]);
    const reasons: string[] = [];
    if (badCornerIndices.length > 0) {
      reasons.push(
        lang === 'en'
          ? 'duplicate corner or corner containing opposite colors'
          : 'có viên góc bị trùng màu hoặc chứa 2 màu đối diện nhau',
      );
    }
    if (mirroredCornerIndices.length > 0) {
      reasons.push(
        lang === 'en'
          ? 'corner with reversed 3-color cyclic order (2 stickers swapped on a corner)'
          : 'có viên góc bị ngược thứ tự 3 màu (nhầm 2 ô trên cùng 1 góc)',
      );
    }
    if (badEdgeIndices.length > 0) {
      reasons.push(
        lang === 'en'
          ? 'duplicate edge or edge with opposite colors'
          : 'có viên cạnh bị trùng hoặc chứa 2 màu đối diện nhau',
      );
    }
    issues.push({
      code: 'INVALID_PIECES',
      title:
        lang === 'en'
          ? 'Impossible corner or edge pieces'
          : 'Tổ hợp viên góc / viên cạnh không tồn tại',
      detail:
        lang === 'en'
          ? `Detected: ${reasons.join('; ')}. Please check the highlighted stickers.`
          : `Phát hiện ${reasons.join('; ')}. Hãy kiểm tra lại các ô đang được viền nổi bật.`,
      highlightedIndices: highlighted,
    });
    return {
      valid: false,
      issues,
      highlightedIndices: highlighted,
    };
  }

  // 6. Check orientation & permutation parity invariants
  const twistSum = cornerTwists.reduce((acc, t) => acc + t, 0);
  if (twistSum % 3 !== 0) {
    const twistedCorners: number[] = [];
    for (let i = 0; i < 8; i++) {
      if (cornerTwists[i] !== 0) {
        twistedCorners.push(...CORNER_FACELETS[i]);
      }
    }
    const directionHint =
      lang === 'en'
        ? twistSum % 3 === 1
          ? 'twisted clockwise'
          : 'twisted counter-clockwise'
        : twistSum % 3 === 1
        ? 'bị xoắn cùng chiều kim đồng hồ'
        : 'bị xoắn ngược chiều kim đồng hồ';
    issues.push({
      code: 'CORNER_TWIST',
      title: lang === 'en' ? 'Corner Twist Error' : 'Lỗi xoắn góc (Corner Twist)',
      detail:
        lang === 'en'
          ? `Corner twist sum is not divisible by 3. On a physical cube, at least one corner is ${directionHint} (or two stickers on a corner were mispainted).`
          : `Tổng độ xoắn 8 góc không chia hết cho 3. Trên Rubik ngoài đời có ít nhất 1 góc ${directionHint} (hoặc bạn tô nhầm 2 màu của 1 góc).`,
      highlightedIndices: twistedCorners,
    });
  }

  const flipSum = edgeFlips.reduce((acc, f) => acc + f, 0);
  if (flipSum % 2 !== 0) {
    const flippedEdges: number[] = [];
    for (let i = 0; i < 12; i++) {
      if (edgeFlips[i] !== 0) {
        flippedEdges.push(...EDGE_FACELETS[i]);
      }
    }
    issues.push({
      code: 'EDGE_FLIP',
      title: lang === 'en' ? 'Edge Flip Error' : 'Lỗi lật cạnh (Edge Flip)',
      detail:
        lang === 'en'
          ? 'An odd number of edges are flipped. Check if a physical edge was reassembled backwards or 2 stickers of an edge were swapped.'
          : 'Số viên cạnh bị lật ngược là số lẻ. Hãy kiểm tra xem có viên cạnh nào trên khối Rubik bị tháo ra lắp ngược, hoặc tô ngược 2 mặt của 1 cạnh.',
      highlightedIndices: flippedEdges,
    });
  }

  const cornerParity = getPermutationParity(cornerPerm);
  const edgeParity = getPermutationParity(edgePerm);
  if (cornerParity !== edgeParity) {
    // Highlight displaced pieces as helpful visual hint
    const displaced: number[] = [];
    for (let i = 0; i < 8; i++) {
      if (cornerPerm[i] !== i) displaced.push(...CORNER_FACELETS[i]);
    }
    for (let i = 0; i < 12; i++) {
      if (edgePerm[i] !== i) displaced.push(...EDGE_FACELETS[i]);
    }
    issues.push({
      code: 'PARITY',
      title: lang === 'en' ? 'Permutation Parity Error' : 'Lỗi chẵn lẻ hoán vị (Parity Error)',
      detail:
        lang === 'en'
          ? 'Corner and edge permutation parity mismatch (typically caused by swapping 2 corners or 2 edges, or reassembling the physical cube incorrectly).'
          : 'Tính chẵn lẻ của góc và cạnh không khớp (thường do tráo nhầm vị trí 2 góc hoặc 2 cạnh, hoặc lắp nhầm khối Rubik ngoài đời).',
      highlightedIndices: deduplicate(displaced),
    });
  }

  if (issues.length > 0) {
    return {
      valid: false,
      issues,
      highlightedIndices: deduplicate(issues.flatMap((i) => i.highlightedIndices)),
    };
  }

  return {
    valid: true,
    issues: [],
    highlightedIndices: [],
  };
}

/**
 * Helper to verify negative-chirality vectors isn't accidentally used without test
 */
export function isOppositeNormal(a: Vec3, b: Vec3): boolean {
  return vecEq(a, negVec(b));
}
