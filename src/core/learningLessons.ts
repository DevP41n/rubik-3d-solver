import {
  CORNER_FACELETS,
  CubeState,
  EDGE_FACELETS,
  Move,
  applyMoves,
  createSolvedCube,
  generateScramble,
  isCenterIndex,
  isSolvedCube,
  parseMoveSequence,
  rotateWholeCube,
} from './cubeModel';
import { solveCFOP } from './solverCFOP';
import { solveLBL } from './solverLBL';
import { solveRoux } from './solverRoux';

export type LearningTrackId = 'lbl' | 'cfop' | 'roux' | 'drills';

export interface LearningLesson {
  stepNumber: number;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  goalVi: string;
  goalEn: string;
  explanationVi: string;
  explanationEn: string;
  algorithms: {
    label: string;
    labelEn: string;
    moves: string;
    note: string;
    noteEn: string;
  }[];
  tipsVi: string[];
  tipsEn: string[];
  demoSetupMoves: Move[];
}

export interface LearningTrackMeta {
  id: LearningTrackId;
  nameVi: string;
  nameEn: string;
  badgeVi: string;
  badgeEn: string;
  descVi: string;
  descEn: string;
  lessons: readonly LearningLesson[];
}

/**
 * Standard Beginner/Speedcubing learning orientation:
 * Yellow on Top (U = Y), White on Bottom (D = W), Green in Front (F = G).
 */
export function createLearningSolvedCube(): CubeState {
  return rotateWholeCube(createSolvedCube(), 'z', 2);
}

// ============================================================================
// TRACK 1: BEGINNER LBL (7 Steps)
// ============================================================================
export const LEARNING_LESSONS: readonly LearningLesson[] = [
  {
    stepNumber: 1,
    titleVi: 'Bước 1: Chữ thập Trắng (White Cross)',
    titleEn: 'Step 1: White Cross',
    subtitleVi: 'Tạo dấu cộng Trắng ở mặt dưới (D) trùng màu tâm các mặt bên',
    subtitleEn: 'Form a White cross on the Bottom (D) matching all 4 side center colors',
    goalVi: '4 viên cạnh Trắng nằm đúng vị trí ở mặt dưới (D) và màu cạnh bên khớp với tâm F, R, B, L.',
    goalEn: 'All 4 white edges sit on the D layer with side stickers aligned to F, R, B, L centers.',
    explanationVi:
      'Đặt mặt Vàng lên trên (U) và mặt Trắng xuống dưới (D). Tìm từng viên cạnh có màu Trắng, đưa lên tầng trên (U), xoay U sao cho màu phụ khớp với tâm mặt bên tương ứng, rồi xoay mặt đó 180° (F2/R2/B2/L2) để đưa xuống mặt Trắng.',
    explanationEn:
      'Hold Yellow on Top (U) and White on Bottom (D). Bring each white edge up to U, rotate U to align its side color with the matching side center, then turn that face 180° (F2/R2/B2/L2) to place it down.',
    algorithms: [
      {
        label: 'Đưa xuống thẳng',
        labelEn: 'Direct insert down',
        moves: 'F2',
        note: 'Khi mặt Trắng ngửa lên U và màu phụ đã khớp tâm F.',
        noteEn: 'When White faces U and the side sticker matches the F center.',
      },
      {
        label: 'Cạnh bị lật ngược',
        labelEn: 'Flipped edge insert',
        moves: "U' R' F R",
        note: 'Khi viên cạnh nằm đúng trên F nhưng mặt Trắng quay ra trước.',
        noteEn: 'When the edge sits above F with White facing Front instead of Up.',
      },
    ],
    tipsVi: [
      'Luôn giữ 6 ô tâm cố định: Vàng trên, Trắng dưới, Xanh lá trước.',
      'Chú ý màu phụ của cạnh Trắng phải khớp màu tâm bên cạnh, không chỉ tạo dấu + trắng.',
    ],
    tipsEn: [
      'Keep centers fixed: Yellow on Top (U), White on Bottom (D), Green in Front (F).',
      'Make sure each white edge matches its adjacent side center, not just the white face.',
    ],
    demoSetupMoves: parseMoveSequence("F2 R' U2 L F'"),
  },
  {
    stepNumber: 2,
    titleVi: 'Bước 2: Góc tầng 1 (Mặt Trắng)',
    titleEn: 'Step 2: First Layer Corners',
    subtitleVi: 'Hoàn thiện toàn bộ mặt Trắng và hàng ngang đầu tiên của 4 mặt bên',
    subtitleEn: 'Complete the White bottom face and the entire first layer',
    goalVi: '4 viên góc chứa màu Trắng được lắp đúng vị trí ở tầng dưới (D).',
    goalEn: 'All 4 corners containing White are seated and oriented properly on layer D.',
    explanationVi:
      'Tìm một viên góc có màu Trắng ở tầng trên (U), xoay tầng U để đưa góc đó nằm ngay phía trên khe góc trống tương ứng (giữa 2 màu tâm trùng với 2 màu còn lại của viên góc), rồi dùng Right Trigger để đưa xuống.',
    explanationEn:
      'Find a white corner in the top layer (U), rotate U so it sits directly above its target slot (between the matching side centers), then apply the Right Trigger until it drops in.',
    algorithms: [
      {
        label: 'Right Trigger (cơ bản)',
        labelEn: 'Right Trigger (standard)',
        moves: "R U R' U'",
        note: 'Lặp lại 1, 3 hoặc 5 lần cho đến khi viên góc Trắng khớp xuống tầng 1.',
        noteEn: 'Repeat 1, 3, or 5 times until the white corner locks cleanly into place.',
      },
      {
        label: 'Đưa nhanh (Trắng quay sang trái)',
        labelEn: 'Quick Left-facing Insert',
        moves: "U R U' R'",
        note: 'Dùng khi viên góc nằm ở trên-phải và mặt Trắng hướng ra mặt trước (F).',
        noteEn: 'Use when the corner sits at top-right with White facing Front (F).',
      },
    ],
    tipsVi: [
      'Nếu viên góc bị kẹt sai vị trí dưới tầng 1, dùng R U R\' U\' để đẩy nó lên tầng U trước.',
      'Trong Focus Mode, các viên tầng 2 và tầng 3 được làm mờ để bạn dễ quan sát góc Trắng.',
    ],
    tipsEn: [
      'If a white corner is stuck in the bottom layer, pop it up to U first with R U R\' U\'.',
      'Focus Mode dims upper layers so you can spot white corners effortlessly.',
    ],
    demoSetupMoves: parseMoveSequence("R U R' U' L' U' L U2 R U2 R'"),
  },
  {
    stepNumber: 3,
    titleVi: 'Bước 3: Tầng 2 (4 cạnh giữa)',
    titleEn: 'Step 3: Middle Layer Edges',
    subtitleVi: 'Đưa 4 viên cạnh không có màu Vàng vào đúng rãnh tầng giữa',
    subtitleEn: 'Insert the 4 non-yellow middle-layer edges into their slots',
    goalVi: 'Hoàn thiện trọn vẹn 2 tầng dưới (F2L cơ bản).',
    goalEn: 'First two layers (D + middle ring) completely solved.',
    explanationVi:
      'Tìm trên tầng U một viên cạnh KHÔNG chứa màu Vàng. Xoay tầng U để màu mặt trước của cạnh trùng với tâm mặt đó (tạo chữ T ngược). Xem màu mặt trên của cạnh thuộc về bên Phải hay bên Trái để chọn công thức rẽ tương ứng.',
    explanationEn:
      'Locate an edge in U without Yellow. Turn U to align its front sticker with its center (making an upside-down T). Check if its top sticker belongs to the Right or Left face.',
    algorithms: [
      {
        label: 'Đưa cạnh sang Phải (UF → FR)',
        labelEn: 'Insert to Right (UF → FR)',
        moves: "U R U' R' U' F' U F",
        note: 'Xoay U tránh xa hướng đích (sang trái), làm Right Trigger, rồi xoay mặt F lắp lại.',
        noteEn: 'Turn U away from target, do Right Trigger, then finish with front insert.',
      },
      {
        label: 'Đưa cạnh sang Trái (UF → FL)',
        labelEn: 'Insert to Left (UF → FL)',
        moves: "U' L' U L U F U' F'",
        note: 'Đối xứng hoàn toàn khi viên cạnh cần đi vào rãnh bên trái.',
        noteEn: 'Exact mirror algorithm when the edge belongs in the left slot.',
      },
    ],
    tipsVi: [
      'Nếu cả 4 cạnh tầng U đều có màu Vàng nhưng tầng 2 chưa xong, nghĩa là có viên bị kẹt ngược trong rãnh — dùng công thức Phải để đẩy nó lên tầng U.',
    ],
    tipsEn: [
      'If every U-layer edge has Yellow while the middle layer is unfinished, pop the trapped edge out using the Right-insert algorithm.',
    ],
    demoSetupMoves: parseMoveSequence("U R U' R' U' F' U F U2 U' L' U L U F U' F'"),
  },
  {
    stepNumber: 4,
    titleVi: 'Bước 4: Chữ thập Vàng (Yellow Cross)',
    titleEn: 'Step 4: Yellow Cross',
    subtitleVi: 'Tạo hình dấu cộng Vàng trên mặt đỉnh (U)',
    subtitleEn: 'Form a Yellow cross on the top face (U)',
    goalVi: '4 viên cạnh tầng trên đều ngửa màu Vàng lên mặt U.',
    goalEn: 'All 4 top-layer edges have Yellow facing Up.',
    explanationVi:
      'Quan sát 4 cạnh trên mặt Vàng (tạm bỏ qua 4 góc). Bạn sẽ thấy 1 trong 4 hình: Chấm (0 cạnh), Chữ L nhỏ (2 cạnh kề), Đường thẳng ngang (2 cạnh đối) hoặc Chữ thập hoàn chỉnh.',
    explanationEn:
      'Inspect only the 4 top edges (ignore corners). You will see a Dot (0), an L-shape (2 adjacent), a Line (2 opposite), or a completed Cross.',
    algorithms: [
      {
        label: 'Đường thẳng ngang (hoặc Chấm)',
        labelEn: 'Horizontal Line (or Dot)',
        moves: "F R U R' U' F'",
        note: 'Đặt đường thẳng nằm ngang (trái-phải) rồi áp dụng 1 lần là ra chữ thập!',
        noteEn: 'Hold the line horizontally (left–right) and apply once to form the cross.',
      },
      {
        label: 'Chữ L góc trên-trái (9 giờ & 12 giờ)',
        labelEn: 'L-Shape (9 & 12 o’clock)',
        moves: "F U R U' R' F'",
        note: 'Đặt góc chữ L ở vị trí 9 giờ và 12 giờ (L + B) để giải chữ thập trong 1 lần.',
        noteEn: 'Position the L at 9 and 12 o’clock (L + B) to solve the cross in one go.',
      },
    ],
    tipsVi: [
      'Chú ý: chỉ quan tâm 4 ô cạnh ở mặt Vàng; các ô góc có màu Vàng hay không chưa quan trọng ở bước này.',
    ],
    tipsEn: [
      'Focus only on the 4 edge stickers on U; corner yellow stickers do not matter yet.',
    ],
    demoSetupMoves: parseMoveSequence("F R U R' U' F'"),
  },
  {
    stepNumber: 5,
    titleVi: 'Bước 5: Hoàn thiện mặt Vàng (Sune)',
    titleEn: 'Step 5: Orient Yellow Face (Sune)',
    subtitleVi: 'Xoay hướng cả 4 góc để mặt trên (U) phủ kín 9 ô màu Vàng',
    subtitleEn: 'Twist all 4 top corners until the entire U face is Yellow',
    goalVi: 'Toàn bộ mặt U có màu Vàng (chưa cần các cạnh bên trùng màu nhau).',
    goalEn: 'All 9 stickers on U are Yellow (side alignment comes next).',
    explanationVi:
      'Dùng duy nhất công thức Sune: R U R\' U R U2 R\'. Quy tắc đặt góc trước khi xoay: Nếu có đúng 1 góc Vàng (hình con cá), đặt góc Vàng đó ở góc trước-trái (UFL). Nếu có 0 góc Vàng, xoay U để màu Vàng nằm ở mặt Trái của góc trước-trái. Nếu có 2 góc Vàng, xoay U để màu Vàng nằm ở mặt Trước của góc trước-trái.',
    explanationEn:
      'Use only Sune: R U R\' U R U2 R\'. Setup rule: with 1 yellow corner (fish), place it at Front-Left (UFL). With 0 yellow corners, turn U so Yellow faces Left at UFL. With 2 yellow corners, turn U so Yellow faces Front at UFL.',
    algorithms: [
      {
        label: 'Công thức Sune',
        labelEn: 'Sune Algorithm',
        moves: "R U R' U R U2 R'",
        note: 'Áp dụng tối đa 2-3 lần theo quy tắc đặt góc trước-trái sẽ phủ kín mặt Vàng.',
        noteEn: 'Repeat up to 2–3 times following the Front-Left rule to orient all corners.',
      },
    ],
    tipsVi: [
      'Khi nhìn thấy hình con cá (1 góc Vàng), đầu cá phải hướng về góc trước-trái (UFL) trước khi chạy Sune.',
    ],
    tipsEn: [
      'When you spot the fish pattern (1 yellow corner), point the fish head to UFL before Sune.',
    ],
    demoSetupMoves: parseMoveSequence("R U2 R' U' R U' R'"),
  },
  {
    stepNumber: 6,
    titleVi: 'Bước 6: Đổi vị trí góc tầng cuối',
    titleEn: 'Step 6: Permute Last Layer Corners',
    subtitleVi: 'Đưa 4 góc tầng Vàng về đúng thứ tự màu cạnh nhau',
    subtitleEn: 'Position all 4 top corners into correct relative order',
    goalVi: 'Cả 4 mặt bên đều có 2 góc trên cùng màu ("đèn pha" ở mọi mặt).',
    goalEn: 'Every side face shows matching top-corner colors ("headlights" on all 4 sides).',
    explanationVi:
      'Tìm một mặt bên có 2 góc tầng trên cùng màu ("cặp mắt / đèn pha"). Xoay tầng U để đưa cặp mắt đó về mặt Trái (L), rồi áp dụng công thức T-Perm. Nếu không có mặt nào có cặp mắt, chạy T-Perm một lần bất kỳ để tạo ra 1 cặp mắt, rồi đưa về L và làm lại.',
    explanationEn:
      'Look for a side face with matching top-left and top-right corners ("headlights"). Turn U to place headlights on Left (L), then execute T-Perm. If none exist, do T-Perm once to create headlights, place them on L, and repeat.',
    algorithms: [
      {
        label: 'T-Perm (đổi 2 góc bên phải)',
        labelEn: 'T-Perm (swap right corners)',
        moves: "R U R' U' R' F R2 U' R' U' R U R' F'",
        note: 'Giữ cặp mắt bên Trái (L), chạy công thức sẽ đồng bộ cả 4 góc tầng trên.',
        noteEn: 'Keep headlights on Left (L); running T-Perm aligns all 4 corners.',
      },
    ],
    tipsVi: [
      'Mẹo nhớ T-Perm: (R U R\' U\') [R\' F R2 U\' R\' U\'] [R U R\' F\'] — ghép từ Right Trigger và Sledgehammer.',
    ],
    tipsEn: [
      'Memory trick: (R U R\' U\') + (R\' F R2 U\' R\' U\') + (R U R\' F\').',
    ],
    demoSetupMoves: parseMoveSequence("F R U' R' U' R U R' F' R U R' U' R' F R F'"),
  },
  {
    stepNumber: 7,
    titleVi: 'Bước 7: Hoàn thiện cạnh tầng cuối',
    titleEn: 'Step 7: Permute Last Layer Edges',
    subtitleVi: 'Hoán vị 3 viên cạnh cuối cùng để giải hoàn chỉnh khối Rubik',
    subtitleEn: 'Cycle the final 3 top edges to completely solve the cube',
    goalVi: 'Toàn bộ 6 mặt của khối Rubik 3x3x3 đều đồng nhất 1 màu.',
    goalEn: 'All 6 faces of the 3x3x3 cube are solid single colors.',
    explanationVi:
      'Xoay U sao cho 4 góc khớp màu với 2 tầng dưới. Nếu có 1 mặt đã hoàn chỉnh hoàn toàn, xoay cả khối/tầng để mặt hoàn chỉnh đó nằm ở mặt Sau (B). Kiểm tra 3 cạnh còn lại cần xoay vòng theo chiều kim đồng hồ (Ub) hay ngược chiều (Ua). Nếu chưa có mặt nào hoàn chỉnh, chạy Ua một lần để xuất hiện mặt hoàn chỉnh rồi đặt ra sau (B).',
    explanationEn:
      'Align U corners with the bottom 2 layers. If one side is completely solved, place it at Back (B). Cycle the remaining 3 edges CCW (Ua) or CW (Ub). If all 4 edges are unsolved, apply Ua once to solve one edge, place it at B, and finish.',
    algorithms: [
      {
        label: 'Ua-Perm (3 cạnh xoay ngược chiều KĐH)',
        labelEn: 'Ua-Perm (3-edge CCW cycle)',
        moves: "R U' R U R U R U' R' U' R2",
        note: 'Đặt mặt đã giải hoàn chỉnh ở phía Sau (B).',
        noteEn: 'Place the solved side face at Back (B).',
      },
      {
        label: 'Ub-Perm (3 cạnh xoay cùng chiều KĐH)',
        labelEn: 'Ub-Perm (3-edge CW cycle)',
        moves: "R2 U R U R' U' R' U' R' U R'",
        note: 'Đặt mặt đã giải hoàn chỉnh ở phía Sau (B).',
        noteEn: 'Place the solved side face at Back (B).',
      },
    ],
    tipsVi: [
      'Chúc mừng! Khi 3 cạnh cuối khớp vào vị trí, bạn đã tự giải hoàn chỉnh khối Rubik 3x3x3 theo phương pháp LBL.',
    ],
    tipsEn: [
      'Congratulations! Once these 3 edges align, you have solved the entire 3x3x3 Rubik’s Cube!',
    ],
    demoSetupMoves: parseMoveSequence("R2 U R U R' U' R' U' R' U R'"),
  },
];

// ============================================================================
// TRACK 2: CFOP SPEEDCUBING (4 Steps)
// ============================================================================
export const CFOP_LESSONS: readonly LearningLesson[] = [
  {
    stepNumber: 1,
    titleVi: 'Bước 1: Cross đáy (Tối ưu ≤ 8 bước)',
    titleEn: 'Step 1: Bottom Cross (≤ 8 moves)',
    subtitleVi: 'Giải trực tiếp chữ thập Trắng ở tầng D mà không cần đưa từng viên lên U',
    subtitleEn: 'Build the White cross directly on D while preserving relative edge order',
    goalVi: '4 cạnh Trắng nằm đúng vị trí ở tầng đáy (D) và trùng màu tâm bên.',
    goalEn: 'All 4 white edges sit in layer D aligned with F, R, B, L centers.',
    explanationVi:
      'Khác với LBL phải đưa từng cạnh lên U, trong CFOP bạn đặt cạnh trực tiếp xuống D theo thứ tự tương đối rồi chỉnh D/D2/D\' một lần để khớp tất cả các tâm.',
    explanationEn:
      'Instead of bringing edges one-by-one to U, CFOP inserts edges directly to D in relative order and finishes with a single D alignment turn.',
    algorithms: [
      {
        label: 'Chèn cạnh lệch tầng giữa',
        labelEn: 'Middle-layer cross insert',
        moves: "R' F R",
        note: 'Đưa cạnh từ rãnh giữa xuống đáy đồng thời giữ cạnh khác nguyên vị trí.',
        noteEn: 'Drop a middle-layer edge into the cross without breaking solved cross edges.',
      },
    ],
    tipsVi: [
      'Tập quan sát trước toàn bộ 4 viên cạnh Trắng trước khi xoay lượt đầu tiên.',
    ],
    tipsEn: [
      'Plan all 4 cross edges during inspection before making your first turn.',
    ],
    demoSetupMoves: parseMoveSequence("D' R2 F' L U2 B"),
  },
  {
    stepNumber: 2,
    titleVi: 'Bước 2: F2L — Ghép cặp Góc & Cạnh',
    titleEn: 'Step 2: F2L — Corner & Edge Pairing',
    subtitleVi: 'Ghép đôi góc Trắng + cạnh tầng 2 trên tầng U rồi lắp vào khe cùng lúc',
    subtitleEn: 'Pair a white corner with its matching edge in U and insert both together',
    goalVi: 'Hoàn thiện trọn vẹn cả 2 tầng dưới (Cross + 4 cặp F2L).',
    goalEn: 'Both bottom layers completely solved via 4 corner-edge pairs.',
    explanationVi:
      'Đưa cả viên góc Trắng và viên cạnh tương ứng lên tầng U. Xếp chúng thành cặp dính nhau (màu Trắng quay ngang) hoặc đối xứng để chèn 1 nhịp vào khe bằng R U R\' hoặc U\' F\' U F.',
    explanationEn:
      'Bring both the corner and its matching edge to U. Pair them side-by-side or set up a 3-move insert like R U R\' or U\' F\' U F.',
    algorithms: [
      {
        label: 'Chèn cặp đã ghép (Basic Insert)',
        labelEn: 'Basic Paired Insert',
        moves: "U R U' R'",
        note: 'Khi góc và cạnh đã dính nhau thành 1 thanh ở tầng U.',
        noteEn: 'When the corner and edge are already paired on top.',
      },
      {
        label: 'Tách & ghép khi Trắng ngửa lên U',
        labelEn: 'White-on-top Pair Setup',
        moves: "R U2 R' U' R U R'",
        note: 'Xoay cạnh khớp tâm, hạ góc xuống tách và ghép lại thành cặp.',
        noteEn: 'Hide the corner, bring the edge into alignment, then pair and insert.',
      },
    ],
    tipsVi: [
      'Luôn xoay khe trống ra phía trước-phải (FR) hoặc dùng khe chưa giải làm chỗ ẩn viên góc.',
    ],
    tipsEn: [
      'Use unsolved F2L slots as free space to separate or pair pieces without breaking solved pairs.',
    ],
    demoSetupMoves: parseMoveSequence("R U2 R' U' R U R' U L' U' L"),
  },
  {
    stepNumber: 3,
    titleVi: 'Bước 3: 2-Look OLL (7 thế OCLL)',
    titleEn: 'Step 3: 2-Look OLL (7 OCLL Cases)',
    subtitleVi: 'Tạo chữ thập Vàng rồi xoay hướng 4 góc chỉ bằng 1 công thức',
    subtitleEn: 'Form the yellow cross then orient all 4 corners in a single algorithm',
    goalVi: 'Toàn bộ 9 ô mặt trên (U) đều có màu Vàng.',
    goalEn: 'Entire U face becomes solid Yellow.',
    explanationVi:
      'Sau khi tạo chữ thập Vàng bằng F R U R\' U\' F\', thay vì lặp lại Sune 2-3 lần, nhận diện ngay 1 trong 7 hình góc (Sune, Anti-Sune, H, Pi, U, T, L) để hoàn thành mặt Vàng trong 1 lượt.',
    explanationEn:
      'After forming the yellow cross, recognize one of the 7 OCLL patterns (Sune, Anti-Sune, H, Pi, U, T, L) to solve the top face in one algorithm.',
    algorithms: [
      {
        label: 'Anti-Sune',
        labelEn: 'Anti-Sune',
        moves: "R U2 R' U' R U' R'",
        note: 'Hình con cá ngược với Sune — đặt góc Vàng ở sau-phải hoặc giải 1 lần.',
        noteEn: 'Mirror of Sune — solves Anti-Sune fish in 7 moves.',
      },
      {
        label: 'Pi / Bruno (0 góc Vàng, 2 đèn pha lệch)',
        labelEn: 'Pi Case (9 moves)',
        moves: "R U2 R2 U' R2 U' R2 U2 R",
        note: 'Công thức 2-gen R-U cực nhanh cho thế Pi.',
        noteEn: 'Fast 2-gen R-U algorithm for Pi OCLL.',
      },
      {
        label: 'Thế U (2 đèn pha trước)',
        labelEn: 'U Case (Headlights in front)',
        moves: "R2 D R' U2 R D' R' U2 R'",
        note: 'Giải thế U trực tiếp trong 9 bước.',
        noteEn: 'Direct 9-move commutator for U OCLL.',
      },
    ],
    tipsVi: [
      'Học thuộc Sune, Anti-Sune, Pi và U trước — chúng giúp tiết kiệm 50% thời gian OLL.',
    ],
    tipsEn: [
      'Start by memorizing Anti-Sune, Pi, and U alongside Sune to cut OLL moves in half.',
    ],
    demoSetupMoves: parseMoveSequence("R' U2 R U R2 U R2 U R2 U2 R'"),
  },
  {
    stepNumber: 4,
    titleVi: 'Bước 4: 2-Look PLL (T/Y + Ua/Ub/H/Z)',
    titleEn: 'Step 4: 2-Look PLL (Corners + Edges)',
    subtitleVi: 'Hoán vị góc (T hoặc Y-Perm) và hoán vị cạnh (Ua/Ub/H/Z-Perm) trong tối đa 2 công thức',
    subtitleEn: 'Permute all corners (T or Y) then finish all edges in 1 algorithm (Ua/Ub/H/Z)',
    goalVi: 'Khối Rubik giải hoàn chỉnh toàn bộ 6 mặt.',
    goalEn: 'All 6 faces solved completely.',
    explanationVi:
      'Nếu có cặp đèn pha, dùng T-Perm với đèn pha bên trái (L). Nếu không có đèn pha nào (đổi chéo góc), dùng Y-Perm 1 lần. Sau đó xử lý 4 cạnh bằng Ua, Ub, H-Perm (đổi đối) hoặc Z-Perm (đổi kề).',
    explanationEn:
      'Use T-Perm with headlights on L, or Y-Perm for diagonal corners. Then solve all remaining edges in 1 look using Ua, Ub, H-Perm, or Z-Perm.',
    algorithms: [
      {
        label: 'Y-Perm (Đổi chéo góc không có đèn pha)',
        labelEn: 'Y-Perm (Diagonal Corner Swap)',
        moves: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
        note: 'Giải góc chéo trong 1 lần thay vì chạy T-Perm 2 lần.',
        noteEn: 'Solves diagonal corner swap in one algorithm instead of two T-Perms.',
      },
      {
        label: 'H-Perm (Đổi 2 cặp cạnh đối diện)',
        labelEn: 'H-Perm (Opposite Edge Swap)',
        moves: "R2 U2 R U2 R2 U2 R2 U2 R U2 R2",
        note: 'Đổi đồng thời UF↔UB và UL↔UR bằng R-U thuần.',
        noteEn: 'Swaps UF↔UB and UL↔UR simultaneously using pure R-U moves.',
      },
    ],
    tipsVi: [
      'Nhận diện đèn pha + màu cạnh đối lập để quyết định nhanh T-Perm hay Y-Perm.',
    ],
    tipsEn: [
      'Check for headlights first to pick T-Perm vs Y-Perm instantaneously.',
    ],
    demoSetupMoves: parseMoveSequence("R2 U2 R U2 R2 U2 R2 U2 R U2 R2"),
  },
];

// ============================================================================
// TRACK 3: ROUX BLOCKBUILDING (4 Steps)
// ============================================================================
export const ROUX_LESSONS: readonly LearningLesson[] = [
  {
    stepNumber: 1,
    titleVi: 'Bước 1: First Block (Khối 1×2×3 bên Trái)',
    titleEn: 'Step 1: First Block (Left 1×2×3)',
    subtitleVi: 'Ghép khối 5 viên (DL, DLF, FL, DBL, BL) tự do ở mặt Trái',
    subtitleEn: 'Build a 1×2×3 block on the Left face (DL, DLF, FL, DBL, BL)',
    goalVi: 'Khối 1×2×3 phía dưới-trái hoàn chỉnh màu khớp với tâm L, D, F, B.',
    goalEn: 'Left 1×2×3 block solved and aligned with L, D, F, and B centers.',
    explanationVi:
      'Roux KHÔNG làm chữ thập Cross! Bạn bắt đầu bằng việc ghép cạnh DL với tâm Trái, rồi ghép 2 cặp (DLF+FL) và (DBL+BL) để tạo thành khối 1×2×3 bên trái. Các mặt R, U, F, B đều tự do di chuyển để tối ưu số bước.',
    explanationEn:
      'Roux skips the Cross! Place DL on the Left center, then pair and insert (DLF+FL) and (DBL+BL) freely using U, R, F, B without worrying about the rest of the cube.',
    algorithms: [
      {
        label: 'Lắp cặp trước-trái (UFL + UF)',
        labelEn: 'Insert Front-Left Pair',
        moves: "L' U' L",
        note: 'Chèn nhanh cặp góc-cạnh vào góc DLF+FL.',
        noteEn: 'Quickly drops the paired corner-edge into DLF+FL.',
      },
      {
        label: 'Lắp cặp bằng mặt F',
        labelEn: 'Front-face Left Insert',
        moves: "F U F'",
        note: 'Giữ nguyên DL và đưa cặp vào từ phía trước.',
        noteEn: 'Preserves DL while inserting into FL+DLF.',
      },
    ],
    tipsVi: [
      'Trong Focus Mode, chỉ riêng 5 viên của khối Trái sáng màu để bạn dễ hình dung blockbuilding.',
    ],
    tipsEn: [
      'Focus Mode highlights only the 5 First Block pieces so you can ignore everything else.',
    ],
    demoSetupMoves: parseMoveSequence("L' U' L F U' F' R U2 L"),
  },
  {
    stepNumber: 2,
    titleVi: 'Bước 2: Second Block (Khối 1×2×3 bên Phải)',
    titleEn: 'Step 2: Second Block (Right 1×2×3)',
    subtitleVi: 'Xây khối 1×2×3 bên Phải bằng các nước R, U và lát giữa mà không phá khối Trái',
    subtitleEn: 'Build the symmetric Right 1×2×3 block without breaking the First Block',
    goalVi: 'Cả 2 khối bên Trái (L) và bên Phải (R) hoàn thiện đối xứng nhau.',
    goalEn: 'Both Left and Right 1×2×3 blocks solved symmetrically.',
    explanationVi:
      'Khi khối Trái đã cố định, bạn đặt cạnh DR xuống đúng vị trí rồi giải 2 cặp (DFR+FR) và (DRB+BR) chủ yếu bằng các nước R và U (kết hợp lật cạnh bằng lát giữa nếu cần).',
    explanationEn:
      'With First Block safe on the left, solve DR then pair (DFR+FR) and (DRB+BR) mostly with 2-gen <R, U> turns.',
    algorithms: [
      {
        label: 'Chèn cặp phải-trước (R-U)',
        labelEn: 'Insert Front-Right Pair',
        moves: "R U R'",
        note: 'Bảo toàn tuyệt đối khối Trái đã ghép.',
        noteEn: 'Completely preserves the Left First Block.',
      },
      {
        label: 'Chèn cặp phải-sau (R-U)',
        labelEn: 'Insert Back-Right Pair',
        moves: "R' U' R",
        note: 'Đưa cặp vào khe sau-phải DRB+BR.',
        noteEn: 'Inserts into the back-right DRB+BR slot.',
      },
    ],
    tipsVi: [
      'Không xoay F hoặc B trực tiếp ở bước này vì sẽ phá khối Trái đang nằm trên D.',
    ],
    tipsEn: [
      'Avoid raw F or B turns here since they break the solved First Block.',
    ],
    demoSetupMoves: parseMoveSequence("R U R' U' R' U2 R U R U' R'"),
  },
  {
    stepNumber: 3,
    titleVi: 'Bước 3: CMLL (Giải 4 góc tầng trên)',
    titleEn: 'Step 3: CMLL (Top Corners)',
    subtitleVi: 'Định hướng và hoán vị 4 viên góc trên mà không cần quan tâm 6 cạnh còn lại',
    subtitleEn: 'Orient and permute all 4 top corners while ignoring the last 6 edges',
    goalVi: '4 viên góc tầng U đúng màu và khớp với 2 khối Trái-Phải.',
    goalEn: 'All 4 U-layer corners oriented and permuted relative to both side blocks.',
    explanationVi:
      'Vì chưa giải cạnh tầng trên nên bạn có thể dùng các công thức tự do hơn mà không sợ làm hỏng cạnh U/M. Có thể làm 2 bước: định hướng góc (Sune/Anti-Sune) rồi hoán vị góc (T/Y-Perm).',
    explanationEn:
      'Since the last 6 edges are not solved yet, you can solve all 4 top corners using OCLL (Sune/Pi/U) + T-Perm or Y-Perm without worrying about U-edge permutation.',
    algorithms: [
      {
        label: 'Sune (Định hướng góc)',
        labelEn: 'Sune (Corner Orientation)',
        moves: "R U R' U R U2 R'",
        note: 'Định hướng góc Vàng mặt trên.',
        noteEn: 'Orients the top-layer corners.',
      },
      {
        label: 'T-Perm (Đổi góc)',
        labelEn: 'T-Perm (Corner Permutation)',
        moves: "R U R' U' R' F R2 U' R' U' R U R' F'",
        note: 'Hoán vị 2 góc bên phải (giữ đèn pha bên trái).',
        noteEn: 'Swaps right corners while keeping headlights on L.',
      },
    ],
    tipsVi: [
      'Focus Mode làm mờ 6 viên cạnh cuối để bạn chỉ nhìn 4 góc trên và 2 khối bên.',
    ],
    tipsEn: [
      'Focus Mode dims the 6 remaining edges so you can spot corner patterns immediately.',
    ],
    demoSetupMoves: parseMoveSequence("R U R' U' R' F R2 U' R' U' R U R' F'"),
  },
  {
    stepNumber: 4,
    titleVi: 'Bước 4: LSE (6 cạnh cuối bằng <M, U>)',
    titleEn: 'Step 4: LSE (Last 6 Edges)',
    subtitleVi: 'Hoàn thiện 6 viên cạnh cuối ở tầng trên và lát giữa',
    subtitleEn: 'Solve the final 6 edges using middle-slice (R/L pair) and U turns',
    goalVi: 'Khối Rubik giải hoàn chỉnh toàn bộ 6 mặt.',
    goalEn: 'Entire 3x3x3 cube completely solved.',
    explanationVi:
      'LSE gồm 3 bước nhỏ: (4a) Định hướng 6 cạnh về màu Trắng/Vàng hướng lên hoặc xuống, (4b) Đưa 2 cạnh UL và UR về đúng vị trí, (4c) Hoán vị 4 cạnh lát giữa bằng R2 L2 và U2. Lưu ý trên hệ quy chiếu tâm cố định, lát M tương ứng xoay đồng thời R\' và L (hoặc R và L\').',
    explanationEn:
      'LSE has 3 mini-phases: (4a) Orient all 6 edges, (4b) Solve UL & UR edges, (4c) Permute the 4 M-slice edges with R2 L2 and U2. In fixed-center notation, M turns are represented by matching R and L pairs.',
    algorithms: [
      {
        label: 'Đảo cạnh bằng M\' U2 M (R\' L F2 R L\')',
        labelEn: 'M-slice 2-cycle (R\' L F2 R L\')',
        moves: "R' L F2 R L'",
        note: 'Hoán đổi cặp cạnh giữa lát M và tầng U.',
        noteEn: 'Cycles edges between the top layer and the M-slice.',
      },
      {
        label: 'Đổi đối M2 U2 M2 U2',
        labelEn: 'M2 U2 M2 U2 (Dots)',
        moves: "R2 L2 U2 R2 L2 U2",
        note: 'Giải thế đổi đối UF↔UB và DF↔DB.',
        noteEn: 'Solves opposite 2-2 edge swap UF↔UB and DF↔DB.',
      },
    ],
    tipsVi: [
      'Nhấn "Xem giải mẫu Bước 4" để quan sát trực tiếp cách Roux Solver xử lý toàn bộ LSE!',
    ],
    tipsEn: [
      'Click "Watch Step 4 Demo" to watch how the Roux Solver finishes LSE step by step!',
    ],
    demoSetupMoves: parseMoveSequence("R2 L2 U2 R2 L2 U2"),
  },
];

// ============================================================================
// TRACK 4: TRIGGER & FINGERTRICK DRILLS (5 Classic Drills)
// ============================================================================
export const DRILL_LESSONS: readonly LearningLesson[] = [
  {
    stepNumber: 1,
    titleVi: 'Bài 1: Sexy Move (R U R\' U\')',
    titleEn: 'Drill 1: Sexy Move (R U R\' U\')',
    subtitleVi: 'Chuỗi 4 nước quan trọng nhất — dùng trong F2L, OLL và T-Perm',
    subtitleEn: 'The most essential 4-move trigger used across F2L, OLL, and PLL',
    goalVi: 'Thực hiện chuẩn xác R U R\' U\' để đưa khối về trạng thái hoàn chỉnh.',
    goalEn: 'Execute R U R\' U\' accurately to return the cube to solved.',
    explanationVi:
      'Sexy Move là tổ hợp 4 bước R U R\' U\'. Nếu lặp lại 6 lần từ khối đã giải, khối sẽ quay về ban đầu. Trong bài thực hành, hãy nhìn mũi tên hoặc gõ phím R → U → R\' → U\' để hoàn thành.',
    explanationEn:
      'The Sexy Move (R U R\' U\') is the cornerstone fingertrick in cubing. Repeat it smoothly until muscle memory takes over.',
    algorithms: [
      {
        label: 'Sexy Move',
        labelEn: 'Sexy Move',
        moves: "R U R' U'",
        note: 'Tay phải đẩy R lên, U sang trái, R\' xuống, U\' trả lại.',
        noteEn: 'Right wrist up, right index flick, right wrist down, left index push.',
      },
    ],
    tipsVi: [
      'Thử dùng bàn phím R, U, Shift+R, Shift+U để luyện tốc độ tay!',
    ],
    tipsEn: [
      'Try using keys R, U, Shift+R, Shift+U to practice execution speed!',
    ],
    demoSetupMoves: parseMoveSequence("U R U' R'"),
  },
  {
    stepNumber: 2,
    titleVi: 'Bài 2: Left Trigger (L\' U\' L U)',
    titleEn: 'Drill 2: Left Trigger (L\' U\' L U)',
    subtitleVi: 'Biến thể tay trái đối xứng của Sexy Move',
    subtitleEn: 'Symmetric left-hand counterpart to the Sexy Move',
    goalVi: 'Thực hiện L\' U\' L U để hoàn chỉnh khối Rubik.',
    goalEn: 'Execute L\' U\' L U cleanly to solve the cube.',
    explanationVi:
      'Dùng cho các viên góc hoặc cặp F2L nằm bên mặt Trái mà không cần xoay cả khối Rubik.',
    explanationEn:
      'Essential for solving left-side corners and F2L pairs without rotating the whole cube.',
    algorithms: [
      {
        label: 'Left Trigger',
        labelEn: 'Left Trigger',
        moves: "L' U' L U",
        note: 'Tay trái đẩy L\' lên, U\' sang phải, L xuống, U trả lại.',
        noteEn: 'Left wrist up, left index flick, left wrist down, right index push.',
      },
    ],
    tipsVi: [
      'Giữ cổ tay trái linh hoạt tương tự tay phải để cân bằng cả hai bên.',
    ],
    tipsEn: [
      'Train your left hand evenly so left-slot F2L pairs feel just as fast as right-slot pairs.',
    ],
    demoSetupMoves: parseMoveSequence("U' L' U L"),
  },
  {
    stepNumber: 3,
    titleVi: 'Bài 3: Sledgehammer (R\' F R F\')',
    titleEn: 'Drill 3: Sledgehammer (R\' F R F\')',
    subtitleVi: 'Tổ hợp lật cạnh trong F2L, OLL và kết thúc T-Perm',
    subtitleEn: 'Edge-control trigger used in F2L, OLL, and T-Perm',
    goalVi: 'Thực hiện R\' F R F\' để đưa khối về trạng thái hoàn chỉnh.',
    goalEn: 'Execute R\' F R F\' cleanly to return to solved.',
    explanationVi:
      'Sledgehammer giúp đưa cặp F2L vào rãnh đồng thời lật định hướng 2 viên cạnh tầng trên để tránh trường hợp chấm (Dot OLL).',
    explanationEn:
      'Sledgehammer inserts an F2L pair while flipping top edges, helping skip Dot OLL cases.',
    algorithms: [
      {
        label: 'Sledgehammer',
        labelEn: 'Sledgehammer',
        moves: "R' F R F'",
        note: 'Gồm 4 nước R\' → F → R → F\'.',
        noteEn: 'Four crisp turns: R\' → F → R → F\'.',
      },
    ],
    tipsVi: [
      'Hedgehog (F R\' F\' R) là phép đảo ngược của Sledgehammer.',
    ],
    tipsEn: [
      'Hedgeslammer (F R\' F\' R) is the exact inverse of Sledgehammer.',
    ],
    demoSetupMoves: parseMoveSequence("F R' F' R"),
  },
  {
    stepNumber: 4,
    titleVi: 'Bài 4: Sune (R U R\' U R U2 R\')',
    titleEn: 'Drill 4: Sune (R U R\' U R U2 R\')',
    subtitleVi: 'Công thức xoay 3 góc tầng trên nổi tiếng và nhanh nhất',
    subtitleEn: 'The fastest 7-move 3-corner twist algorithm on 3x3x3',
    goalVi: 'Thực hiện chuẩn 7 bước Sune để hoàn thành bài tập.',
    goalEn: 'Execute the 7-move Sune sequence cleanly.',
    explanationVi:
      'Sune chỉ dùng 2 mặt R và U (2-gen), xoay hướng 3 góc cùng chiều và giữ nguyên góc UFL.',
    explanationEn:
      'Sune is a pure 2-gen <R, U> algorithm twisting 3 corners clockwise while keeping UFL fixed.',
    algorithms: [
      {
        label: 'Sune',
        labelEn: 'Sune',
        moves: "R U R' U R U2 R'",
        note: 'Luyện đánh R U R\' rồi U R U2 R\' liền mạch.',
        noteEn: 'Flow R U R\' directly into U R U2 R\'.',
      },
    ],
    tipsVi: [
      'Thử thực hiện nhiều lần liên tiếp — áp dụng 6 lần Sune sẽ quay về trạng thái ban đầu.',
    ],
    tipsEn: [
      'Practice repeating Sune smoothly without pausing between R\' and U.',
    ],
    demoSetupMoves: parseMoveSequence("R U2 R' U' R U' R'"),
  },
  {
    stepNumber: 5,
    titleVi: 'Bài 5: T-Perm (14 bước kinh điển)',
    titleEn: 'Drill 5: T-Perm (Classic 14-Move PLL)',
    subtitleVi: 'Công thức PLL phổ biến nhất: đổi 2 góc phải + 2 cạnh trái/phải',
    subtitleEn: 'The most iconic PLL algorithm: swaps right corners and left-right edges',
    goalVi: 'Thực hiện trọn vẹn 14 bước T-Perm để giải hoàn chỉnh khối.',
    goalEn: 'Execute all 14 moves of T-Perm to restore the solved cube.',
    explanationVi:
      'T-Perm là sự kết hợp tuyệt đẹp của Sexy Move + biến thể Sledgehammer: (R U R\' U\') (R\' F R2 U\' R\' U\') (R U R\' F\').',
    explanationEn:
      'T-Perm combines Sexy Move with a modified Sledgehammer: (R U R\' U\') (R\' F R2 U\' R\' U\') (R U R\' F\').',
    algorithms: [
      {
        label: 'T-Perm',
        labelEn: 'T-Perm',
        moves: "R U R' U' R' F R2 U' R' U' R U R' F'",
        note: 'Bấm "Thử lại" hoặc "Gợi ý 1 bước" nếu quên nhịp giữa.',
        noteEn: 'Use Retry or Hint if you forget the mid-sequence transition.',
      },
    ],
    tipsVi: [
      'Tách công thức thành 3 cụm: [R U R\' U\'] + [R\' F R2 U\' R\' U\'] + [R U R\' F\'] để nhớ cực nhanh.',
    ],
    tipsEn: [
      'Chunk into 3 triggers: [R U R\' U\'] + [R\' F R2 U\' R\' U\'] + [R U R\' F\'] for instant recall.',
    ],
    demoSetupMoves: parseMoveSequence("F R U' R' U R U R2 F' R U R U' R'"),
  },
];

export const LEARNING_TRACKS: readonly LearningTrackMeta[] = [
  {
    id: 'lbl',
    nameVi: 'Cơ bản (LBL 7 bước)',
    nameEn: 'Beginner (7-Step LBL)',
    badgeVi: '7 bước',
    badgeEn: '7 steps',
    descVi: 'Lộ trình từng tầng dễ hiểu nhất cho người mới bắt đầu.',
    descEn: 'The easiest layer-by-layer path for first-time solvers.',
    lessons: LEARNING_LESSONS,
  },
  {
    id: 'cfop',
    nameVi: 'CFOP Speedcube',
    nameEn: 'CFOP Speedcubing',
    badgeVi: '4 bước',
    badgeEn: '4 steps',
    descVi: 'Ghép cặp F2L + 2-Look OLL + PLL tăng tốc độ giải.',
    descEn: 'F2L pairing + 2-Look OLL + PLL for speedcubing.',
    lessons: CFOP_LESSONS,
  },
  {
    id: 'roux',
    nameVi: 'Roux Blockbuilding',
    nameEn: 'Roux Blockbuilding',
    badgeVi: '4 bước',
    badgeEn: '4 steps',
    descVi: 'Xây 2 khối 1×2×3 bên hông + CMLL + 6 cạnh cuối.',
    descEn: 'Build Left/Right 1×2×3 blocks + CMLL + Last 6 Edges.',
    lessons: ROUX_LESSONS,
  },
  {
    id: 'drills',
    nameVi: 'Luyện công thức',
    nameEn: 'Trigger Drills',
    badgeVi: '5 bài',
    badgeEn: '5 drills',
    descVi: 'Luyện phản xạ tay với Sexy Move, Sledgehammer, Sune & T-Perm.',
    descEn: 'Build muscle memory on Sexy Move, Sledgehammer, Sune & T-Perm.',
    lessons: DRILL_LESSONS,
  },
];

export function getTrackLessons(trackId: LearningTrackId): readonly LearningLesson[] {
  return LEARNING_TRACKS.find((t) => t.id === trackId)?.lessons ?? LEARNING_LESSONS;
}

// ============================================================================
// COMPLETION CHECKERS & PRACTICE GENERATORS FOR ALL TRACKS
// ============================================================================

function checkCross(s: CubeState): boolean {
  const cD = s[31];
  const cF = s[22];
  const cR = s[13];
  const cB = s[49];
  const cL = s[40];
  return (
    s[28] === cD && s[25] === cF &&
    s[32] === cD && s[16] === cR &&
    s[34] === cD && s[52] === cB &&
    s[30] === cD && s[43] === cL
  );
}

function checkFirstLayer(s: CubeState): boolean {
  const cD = s[31];
  const cF = s[22];
  const cR = s[13];
  const cB = s[49];
  const cL = s[40];
  return (
    checkCross(s) &&
    s[29] === cD && s[26] === cF && s[15] === cR &&
    s[27] === cD && s[44] === cL && s[24] === cF &&
    s[33] === cD && s[53] === cB && s[42] === cL &&
    s[35] === cD && s[17] === cR && s[51] === cB
  );
}

function checkF2L(s: CubeState): boolean {
  const cF = s[22];
  const cR = s[13];
  const cB = s[49];
  const cL = s[40];
  return (
    checkFirstLayer(s) &&
    s[23] === cF && s[12] === cR &&
    s[21] === cF && s[41] === cL &&
    s[50] === cB && s[39] === cL &&
    s[48] === cB && s[14] === cR
  );
}

function checkRouxFB(s: CubeState): boolean {
  const cD = s[31];
  const cL = s[40];
  const cF = s[22];
  const cB = s[49];
  return (
    s[30] === cD && s[43] === cL &&
    s[27] === cD && s[44] === cL && s[24] === cF &&
    s[21] === cF && s[41] === cL &&
    s[33] === cD && s[53] === cB && s[42] === cL &&
    s[50] === cB && s[39] === cL
  );
}

function checkRouxSB(s: CubeState): boolean {
  const cD = s[31];
  const cR = s[13];
  const cF = s[22];
  const cB = s[49];
  return (
    checkRouxFB(s) &&
    s[32] === cD && s[16] === cR &&
    s[29] === cD && s[26] === cF && s[15] === cR &&
    s[23] === cF && s[12] === cR &&
    s[35] === cD && s[17] === cR && s[51] === cB &&
    s[48] === cB && s[14] === cR
  );
}

function checkRouxCMLL(s: CubeState): boolean {
  const cU = s[4];
  return (
    checkRouxSB(s) &&
    s[0] === cU && s[2] === cU && s[6] === cU && s[8] === cU &&
    s[18] === s[20] &&
    s[9] === s[11] &&
    s[45] === s[47] &&
    s[36] === s[38]
  );
}

export function isLearningStepCompleted(
  stepNumber: number,
  state: CubeState,
  trackId: LearningTrackId = 'lbl',
): boolean {
  if (trackId === 'drills') {
    return isSolvedCube(state);
  }

  if (trackId === 'cfop') {
    if (stepNumber === 1) return checkCross(state);
    if (stepNumber === 2) return checkF2L(state);
    if (stepNumber === 3) {
      const cU = state[4];
      return (
        checkF2L(state) &&
        state[0] === cU && state[1] === cU && state[2] === cU &&
        state[3] === cU && state[5] === cU &&
        state[6] === cU && state[7] === cU && state[8] === cU
      );
    }
    return isSolvedCube(state);
  }

  if (trackId === 'roux') {
    if (stepNumber === 1) return checkRouxFB(state);
    if (stepNumber === 2) return checkRouxSB(state);
    if (stepNumber === 3) return checkRouxCMLL(state);
    return isSolvedCube(state);
  }

  // Default: 'lbl'
  if (stepNumber === 1) return checkCross(state);
  if (stepNumber === 2) return checkFirstLayer(state);
  if (stepNumber === 3) return checkF2L(state);

  const cU = state[4];
  const yellowCrossDone =
    checkF2L(state) &&
    state[1] === cU && state[3] === cU && state[5] === cU && state[7] === cU;
  if (stepNumber === 4) return yellowCrossDone;

  const yellowFaceDone =
    yellowCrossDone &&
    state[0] === cU && state[2] === cU && state[6] === cU && state[8] === cU;
  if (stepNumber === 5) return yellowFaceDone;

  const cornersPermuted =
    yellowFaceDone &&
    state[18] === state[20] &&
    state[9] === state[11] &&
    state[45] === state[47] &&
    state[36] === state[38];
  if (stepNumber === 6) return cornersPermuted;

  return isSolvedCube(state);
}

/**
 * Generates a fresh practice state at the start of `stepNumber` in `trackId`.
 */
export function generatePracticeStateForStep(
  stepNumber: number,
  trackId: LearningTrackId = 'lbl',
): CubeState {
  const solved = createLearningSolvedCube();
  const lessons = getTrackLessons(trackId);
  const lesson = lessons[stepNumber - 1] ?? lessons[0];

  if (trackId === 'drills') {
    return applyMoves(solved, lesson.demoSetupMoves);
  }

  for (let attempt = 0; attempt < 15; attempt++) {
    let candidate: CubeState;

    if (trackId === 'cfop') {
      if (stepNumber === 1) {
        candidate = applyMoves(solved, generateScramble(10));
      } else {
        const scrambled = applyMoves(solved, generateScramble(20));
        const sol = solveCFOP(scrambled, 'W');
        let cur = scrambled.slice();
        for (let s = 0; s < stepNumber - 1; s++) {
          cur = applyMoves(cur, sol.stages[s].moves);
        }
        candidate = cur;
      }
    } else if (trackId === 'roux') {
      if (stepNumber === 1) {
        candidate = applyMoves(solved, generateScramble(12));
      } else {
        const scrambled = applyMoves(solved, generateScramble(20));
        const sol = solveRoux(scrambled, 'W');
        let cur = scrambled.slice();
        for (let s = 0; s < stepNumber - 1; s++) {
          cur = applyMoves(cur, sol.stages[s].moves);
        }
        candidate = cur;
      }
    } else {
      // LBL
      if (stepNumber === 1) {
        candidate = applyMoves(solved, generateScramble(8));
      } else if (stepNumber === 2) {
        const triggers = ["R U R' U'", "L' U' L U", "F' U' F U", "B U B' U'"];
        let cur = solved.slice();
        const count = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          cur = applyMoves(cur, triggers[Math.floor(Math.random() * triggers.length)]);
          cur = applyMoves(cur, ['U', "U'", 'U2'][Math.floor(Math.random() * 3)] as Move);
        }
        candidate = cur;
      } else {
        const scrambled = applyMoves(solved, generateScramble(18));
        const sol = solveLBL(scrambled, 'W');
        let cur = scrambled.slice();
        for (let s = 0; s < stepNumber - 1; s++) {
          cur = applyMoves(cur, sol.stages[s].moves);
        }
        candidate = cur;
      }
    }

    if (!isLearningStepCompleted(stepNumber, candidate, trackId)) {
      return candidate;
    }
  }

  return applyMoves(solved, lesson.demoSetupMoves);
}

/**
 * Compute Focus Mode active sticker set (boolean[54]: true = bright, false = grayed out).
 */
export function getLearningFocusMask(
  stepNumber: number,
  state: CubeState,
  trackId: LearningTrackId = 'lbl',
): boolean[] {
  const mask = new Array<boolean>(54).fill(false);

  for (let i = 0; i < 54; i++) {
    if (isCenterIndex(i)) mask[i] = true;
  }

  const cD = state[31]; // White
  const cU = state[4];  // Yellow
  const cL = state[40]; // Left
  const cR = state[13]; // Right
  const cF = state[22]; // Front
  const cB = state[49]; // Back

  if (trackId === 'drills') {
    mask.fill(true);
    return mask;
  }

  if (trackId === 'roux') {
    const highlightPieceColors = (colors: Set<string>) => {
      for (const [e0, e1] of EDGE_FACELETS) {
        const a = state[e0];
        const b = state[e1];
        if (colors.has(a) && colors.has(b)) {
          mask[e0] = true;
          mask[e1] = true;
        }
      }
      for (const [c0, c1, c2] of CORNER_FACELETS) {
        const a = state[c0];
        const b = state[c1];
        const c = state[c2];
        if (colors.has(a) && colors.has(b) && colors.has(c)) {
          mask[c0] = true;
          mask[c1] = true;
          mask[c2] = true;
        }
      }
    };

    // First block colors: D, L, F, B (pieces containing L + D/F/B)
    const highlightLeftBlock = () => {
      for (const [e0, e1] of EDGE_FACELETS) {
        const a = state[e0];
        const b = state[e1];
        if ((a === cL || b === cL) && a !== cU && b !== cU) {
          mask[e0] = true;
          mask[e1] = true;
        }
      }
      for (const [c0, c1, c2] of CORNER_FACELETS) {
        const set = new Set([state[c0], state[c1], state[c2]]);
        if (set.has(cL) && set.has(cD)) {
          mask[c0] = true;
          mask[c1] = true;
          mask[c2] = true;
        }
      }
    };

    const highlightRightBlock = () => {
      for (const [e0, e1] of EDGE_FACELETS) {
        const a = state[e0];
        const b = state[e1];
        if ((a === cR || b === cR) && a !== cU && b !== cU) {
          mask[e0] = true;
          mask[e1] = true;
        }
      }
      for (const [c0, c1, c2] of CORNER_FACELETS) {
        const set = new Set([state[c0], state[c1], state[c2]]);
        if (set.has(cR) && set.has(cD)) {
          mask[c0] = true;
          mask[c1] = true;
          mask[c2] = true;
        }
      }
    };

    void highlightPieceColors;
    void cF;
    void cB;

    if (stepNumber === 1) {
      highlightLeftBlock();
      return mask;
    }
    if (stepNumber === 2) {
      highlightLeftBlock();
      highlightRightBlock();
      return mask;
    }
    if (stepNumber === 3) {
      highlightLeftBlock();
      highlightRightBlock();
      for (const [c0, c1, c2] of CORNER_FACELETS) {
        const set = new Set([state[c0], state[c1], state[c2]]);
        if (set.has(cU)) {
          mask[c0] = true;
          mask[c1] = true;
          mask[c2] = true;
        }
      }
      return mask;
    }
    mask.fill(true);
    return mask;
  }

  // Map CFOP steps onto equivalent focus masks
  const effectiveLblStep =
    trackId === 'cfop'
      ? stepNumber === 1
        ? 1
        : stepNumber === 2
        ? 3
        : stepNumber === 3
        ? 5
        : 7
      : stepNumber;

  if (effectiveLblStep === 1) {
    for (const [e0, e1] of EDGE_FACELETS) {
      if (state[e0] === cD || state[e1] === cD) {
        mask[e0] = true;
        mask[e1] = true;
      }
    }
    return mask;
  }

  if (effectiveLblStep === 2) {
    for (const [e0, e1] of EDGE_FACELETS) {
      if (state[e0] === cD || state[e1] === cD) {
        mask[e0] = true;
        mask[e1] = true;
      }
    }
    for (const [c0, c1, c2] of CORNER_FACELETS) {
      if (state[c0] === cD || state[c1] === cD || state[c2] === cD) {
        mask[c0] = true;
        mask[c1] = true;
        mask[c2] = true;
      }
    }
    return mask;
  }

  if (effectiveLblStep === 3) {
    for (let i = 27; i < 36; i++) mask[i] = true;
    for (const idx of [15, 16, 17, 24, 25, 26, 42, 43, 44, 51, 52, 53]) mask[idx] = true;
    for (const [e0, e1] of EDGE_FACELETS) {
      const a = state[e0];
      const b = state[e1];
      if (a !== cD && b !== cD && a !== cU && b !== cU) {
        mask[e0] = true;
        mask[e1] = true;
      }
    }
    if (trackId === 'cfop') {
      // Also highlight all White corners wherever they are so F2L pairs shine!
      for (const [c0, c1, c2] of CORNER_FACELETS) {
        if (state[c0] === cD || state[c1] === cD || state[c2] === cD) {
          mask[c0] = true;
          mask[c1] = true;
          mask[c2] = true;
        }
      }
    }
    return mask;
  }

  for (let i = 27; i < 36; i++) mask[i] = true;
  for (const idx of [12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 39, 40, 41, 42, 43, 44, 48, 49, 50, 51, 52, 53]) {
    mask[idx] = true;
  }

  if (effectiveLblStep === 4) {
    for (const [e0, e1] of EDGE_FACELETS.slice(0, 4)) {
      if (state[e0] === cU) mask[e0] = true;
      if (state[e1] === cU) mask[e1] = true;
    }
    mask[1] = mask[3] = mask[5] = mask[7] = true;
    return mask;
  }

  if (effectiveLblStep === 5) {
    for (let i = 0; i < 9; i++) mask[i] = true;
    for (const [c0, c1, c2] of CORNER_FACELETS.slice(0, 4)) {
      if (state[c0] === cU) mask[c0] = true;
      if (state[c1] === cU) mask[c1] = true;
      if (state[c2] === cU) mask[c2] = true;
    }
    if (trackId === 'cfop') {
      for (const [e0, e1] of EDGE_FACELETS.slice(0, 4)) {
        if (state[e0] === cU) mask[e0] = true;
        if (state[e1] === cU) mask[e1] = true;
      }
    }
    return mask;
  }

  if (effectiveLblStep === 6) {
    for (let i = 0; i < 9; i++) mask[i] = true;
    for (const [c0, c1, c2] of CORNER_FACELETS.slice(0, 4)) {
      mask[c0] = true;
      mask[c1] = true;
      mask[c2] = true;
    }
    return mask;
  }

  mask.fill(true);
  return mask;
}
