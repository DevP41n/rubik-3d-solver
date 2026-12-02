import React, { useMemo, useState } from 'react';
import {
  COLOR_META,
  DEFAULT_FACE_COLOR,
  FaceName,
  Move,
  getMoveDescription,
  parseMove,
  parseMoveSequence,
} from '../core/cubeModel';
import { useCubeStore } from '../store/useCubeStore';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

const FACE_INFO: readonly {
  face: FaceName;
  enWord: string;
  nameVi: string;
  nameEn: string;
  cwHintVi: string;
  cwHintEn: string;
}[] = [
  {
    face: 'U',
    enWord: 'Up',
    nameVi: 'Mặt Trên',
    nameEn: 'Up Face',
    cwHintVi: 'Nhìn từ trên xuống: xoay sang trái (Trước → Trái → Sau → Phải)',
    cwHintEn: 'Looking from above: turns clockwise (Front → Left → Back → Right)',
  },
  {
    face: 'D',
    enWord: 'Down',
    nameVi: 'Mặt Dưới',
    nameEn: 'Down Face',
    cwHintVi: 'Nhìn từ dưới lên: xoay sang phải (Trước → Phải → Sau → Trái)',
    cwHintEn: 'Looking from below: turns clockwise (Front → Right → Back → Left)',
  },
  {
    face: 'F',
    enWord: 'Front',
    nameVi: 'Mặt Trước',
    nameEn: 'Front Face',
    cwHintVi: 'Đối diện trực tiếp với bạn: xoay theo kim đồng hồ (Trên → Phải → Dưới → Trái)',
    cwHintEn: 'Facing directly at you: turns clockwise (Up → Right → Down → Left)',
  },
  {
    face: 'B',
    enWord: 'Back',
    nameVi: 'Mặt Sau',
    nameEn: 'Back Face',
    cwHintVi: 'Lưu ý: Nhìn từ phía sau lại! Nên B cùng chiều KĐH sẽ xoay ngược lại với F (Trên → Trái)',
    cwHintEn: 'Watch out: Look from the back! B clockwise rotates opposite to F (Up → Left)',
  },
  {
    face: 'R',
    enWord: 'Right',
    nameVi: 'Mặt Phải',
    nameEn: 'Right Face',
    cwHintVi: 'Nhìn từ bên phải vào: cạnh trước đi LÊN trên (Trước → Trên → Sau → Dưới)',
    cwHintEn: 'Looking from the right: front edge goes UP (Front → Up → Back → Down)',
  },
  {
    face: 'L',
    enWord: 'Left',
    nameVi: 'Mặt Trái',
    nameEn: 'Left Face',
    cwHintVi: 'Lưu ý: Nhìn từ bên trái vào! Cạnh trước đi XUỐNG dưới (Trên → Trước → Dưới → Sau)',
    cwHintEn: 'Watch out: Look from the left! Front edge goes DOWN (Up → Front → Down → Back)',
  },
];

const EXAMPLE_PRESETS: readonly { label: string; alg: string }[] = [
  { label: "L B R' U L2", alg: "L B R' U L2" },
  { label: "R U R' U'", alg: "R U R' U'" },
  { label: "F R U R' U' F'", alg: "F R U R' U' F'" },
  { label: "R U R' U R U2 R'", alg: "R U R' U R U2 R'" },
];

export const GuidePanel: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const guidePreviewMove = useCubeStore((s) => s.guidePreviewMove);
  const solutionMoves = useCubeStore((s) => s.solutionMoves);
  const playbackIndex = useCubeStore((s) => s.playbackIndex);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);

  const previewGuideMove = useCubeStore((s) => s.previewGuideMove);
  const runGuideSequence = useCubeStore((s) => s.runGuideSequence);
  const resetGuideCube = useCubeStore((s) => s.resetGuideCube);
  const requestCameraView = useCubeStore((s) => s.requestCameraView);
  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const jumpToStep = useCubeStore((s) => s.jumpToStep);

  const [formulaInput, setFormulaInput] = useState("L B R' U L2");
  const isEn = language === 'en';

  const parsedDecoder = useMemo(() => {
    const trimmed = formulaInput.trim();
    if (!trimmed) {
      return { moves: [] as Move[], error: null as string | null };
    }
    try {
      // Normalize smart quotes / spaces gracefully
      const normalized = trimmed.replace(/[’‘]/g, "'");
      return { moves: parseMoveSequence(normalized), error: null };
    } catch {
      return {
        moves: [] as Move[],
        error: isEn
          ? "Invalid token found. Only use U, D, L, R, F, B optionally followed by ' or 2 (e.g. L B R' U L2)."
          : "Ký hiệu chưa hợp lệ. Chỉ dùng các chữ cái viết hoa U, D, L, R, F, B kèm ' hoặc 2 (ví dụ: L B R' U L2).",
      };
    }
  }, [formulaInput, isEn]);

  const getStepHintDetail = (move: Move): string => {
    const { face, modifier } = parseMove(move);
    const faceMap = FACE_INFO.find((f) => f.face === face)!;
    if (modifier === '2') {
      return isEn
        ? `Turn ${faceMap.nameEn} (${face}) 180° — half turn (direction doesn't matter).`
        : `Xoay ${faceMap.nameVi} (${face}) nửa vòng 180° (xoay chiều nào cũng ra cùng vị trí).`;
    }
    if (modifier === "'") {
      return isEn
        ? `Look directly at ${faceMap.nameEn} (${face}) and turn 90° counter-clockwise ("${face} prime").`
        : `Nhìn thẳng vào ${faceMap.nameVi} (${face}), xoay 90° NGƯỢC chiều kim đồng hồ (đọc là "${face} phẩy / prime").`;
    }
    return isEn
      ? `Look directly at ${faceMap.nameEn} (${face}) and turn 90° clockwise. ${faceMap.cwHintEn}`
      : `Nhìn thẳng vào ${faceMap.nameVi} (${face}), xoay 90° CÙNG chiều kim đồng hồ. ${faceMap.cwHintVi}`;
  };

  const getMoveBadgeColor = (move: Move) => {
    const { modifier } = parseMove(move);
    if (modifier === '2') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/40';
    }
    if (modifier === "'") {
      return 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40';
    }
    return 'bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/40';
  };

  const glossaryItems = isEn
    ? [
        {
          term: 'Scramble',
          def: 'A random sequence of ~20 moves used to mix up a solved cube fairly.',
        },
        {
          term: 'Prime (\')',
          def: "Apostrophe after a letter (e.g. R') means counter-clockwise 90° when looking straight at that face.",
        },
        {
          term: 'Cross & F2L',
          def: 'Cross = 4 bottom edges; F2L (First Two Layers) = solving the bottom 2 layers by pairing corners with edges.',
        },
        {
          term: 'OLL & PLL',
          def: 'OLL = Orient Last Layer (make top solid color); PLL = Permute Last Layer (move top pieces to solved spots).',
        },
        {
          term: 'Parity / Twist',
          def: 'Impossible cube states (1 twisted corner, 1 flipped edge, or 2 swapped pieces) caused by physical misassembly or miscoloring.',
        },
      ]
    : [
        {
          term: 'Scramble (Tráo khối)',
          def: 'Chuỗi ~20 ký hiệu xoay ngẫu nhiên để xáo trộn khối Rubik trước khi giải.',
        },
        {
          term: "Dấu phẩy ' (Prime)",
          def: "Đọc là 'phẩy' hoặc 'prime' (vd R'), nghĩa là xoay ngược chiều kim đồng hồ 90° khi nhìn thẳng vào mặt đó.",
        },
        {
          term: 'Cross & F2L',
          def: 'Cross là dấu cộng đáy 4 cạnh; F2L (First Two Layers) là giải đồng thời 2 tầng đầu bằng cách ghép cặp Góc + Cạnh.',
        },
        {
          term: 'OLL & PLL',
          def: 'OLL là định hướng toàn bộ mặt trên về 1 màu (thường là Vàng); PLL là hoán vị góc và cạnh tầng trên để giải hoàn chỉnh.',
        },
        {
          term: 'Parity / Xoắn góc',
          def: 'Các lỗi khiến Rubik không thể giải được (1 góc bị xoay ngược, 1 cạnh bị lật hoặc 2 viên bị đổi chỗ cho nhau).',
        },
      ];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Intro & Quick Reset */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-sky-500" />
              {isEn ? 'Rubik’s Cube Notation & Anatomy' : 'Giải thích chi tiết Ký hiệu & Cấu tạo Rubik'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEn
                ? 'Tap any letter, move, or formula below to see it rotate live on the 3D cube!'
                : 'Chạm vào bất kỳ chữ cái, ký hiệu hay công thức nào bên dưới để xem khối 3D xoay trực tiếp!'}
            </p>
          </div>
          <button
            type="button"
            onClick={resetGuideCube}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isEn ? 'Reset 3D' : 'Reset 3D'}
          </button>
        </div>

        {guidePreviewMove && (
          <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-500/40 p-2.5 flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg text-sm font-black bg-sky-500 text-white dark:text-slate-950 shrink-0">
              {guidePreviewMove}
            </span>
            <span className="text-xs font-medium text-sky-900 dark:text-sky-100">
              {getMoveDescription(guidePreviewMove, language)}
            </span>
          </div>
        )}
      </div>

      {/* SECTION 1: Formula Decoder with L B R' U L2 */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {isEn ? "Formula Decoder (e.g. L B R' U L2)" : "Giải mã chuỗi công thức (vd: L B R' U L2)"}
          </h3>
        </div>

        {/* Preset pills */}
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_PRESETS.map((ex) => (
            <button
              key={ex.alg}
              type="button"
              onClick={() => setFormulaInput(ex.alg)}
              className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold border transition cursor-pointer ${
                formulaInput.trim() === ex.alg
                  ? 'bg-indigo-50 border-indigo-400 text-indigo-700 dark:bg-indigo-500/20 dark:border-indigo-400 dark:text-indigo-200'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300'
              }`}
            >
              {ex.label}
            </button>
          ))}
        </div>

        {/* Input + Play button */}
        <div className="flex gap-2">
          <input
            type="text"
            value={formulaInput}
            onChange={(e) => setFormulaInput(e.target.value)}
            placeholder="L B R' U L2"
            aria-label={isEn ? 'Enter Rubik notation sequence' : 'Nhập chuỗi ký hiệu Rubik'}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl font-mono text-sm font-bold bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="button"
            disabled={parsedDecoder.moves.length === 0 || !!parsedDecoder.error}
            onClick={() => runGuideSequence(parsedDecoder.moves, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 dark:disabled:from-slate-800 dark:disabled:to-slate-800 dark:disabled:text-slate-500 text-white shadow transition cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isEn ? 'Play on 3D' : 'Chạy 3D'}
          </button>
        </div>

        {parsedDecoder.error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 p-2.5 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{parsedDecoder.error}</span>
          </div>
        )}

        {/* Active Playback Mini Bar when running a guide sequence */}
        {solutionMoves.length > 0 && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
              {playbackIndex < solutionMoves.length
                ? `${isEn ? 'Step' : 'Bước'} ${playbackIndex + 1}/${solutionMoves.length}: ${
                    solutionMoves[playbackIndex]
                  }`
                : isEn
                ? 'Sequence finished!'
                : 'Đã chạy xong chuỗi!'}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => jumpToStep(0)}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-transparent dark:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={stepBackward}
                disabled={playbackIndex === 0 || !!activeAnimation}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:border-transparent dark:text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="p-1.5 rounded-lg bg-sky-500 text-white dark:text-slate-950 cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={stepForward}
                disabled={playbackIndex >= solutionMoves.length || !!activeAnimation}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:border-transparent dark:text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Step-by-Step Breakdown Cards */}
        {parsedDecoder.moves.length > 0 && (
          <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
            {parsedDecoder.moves.map((m, idx) => (
              <button
                key={`${m}-${idx}`}
                type="button"
                onClick={() => previewGuideMove(m)}
                className="w-full text-left rounded-xl bg-slate-50 hover:bg-sky-50/70 dark:bg-slate-950/70 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 p-2.5 flex items-start gap-2.5 transition cursor-pointer"
              >
                <span className="text-[11px] font-bold text-slate-400 mt-1 w-4 shrink-0">
                  {idx + 1}.
                </span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-xs font-black border shrink-0 ${getMoveBadgeColor(
                    m,
                  )}`}
                >
                  {m}
                </span>
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {getStepHintDetail(m)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: 6 Face Letters (U, D, R, L, F, B) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5" />
          {isEn ? '1. The 6 Face Letters (U, D, F, B, R, L)' : '1. Ý nghĩa 6 chữ cái mặt xoay (U, D, F, B, R, L)'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {FACE_INFO.map((item) => {
            const color = DEFAULT_FACE_COLOR[item.face];
            const meta = COLOR_META[color];
            return (
              <div
                key={item.face}
                className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border border-slate-400/70 dark:border-black/40 shadow-inner shrink-0"
                      style={{
                        backgroundColor: meta.hex,
                        color: color === 'W' || color === 'Y' ? '#0f172a' : '#ffffff',
                      }}
                    >
                      {item.face}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.face} = {item.enWord}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          ({isEn ? item.nameEn : item.nameVi})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                        {isEn ? item.cwHintEn : item.cwHintVi}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => requestCameraView(item.face)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                    title={isEn ? `Look at ${item.face}` : `Xoay camera nhìn mặt ${item.face}`}
                  >
                    <Eye className="w-3 h-3" />
                    {isEn ? 'View' : 'Nhìn'}
                  </button>
                  {(['', "'", '2'] as const).map((mod) => {
                    const mv = `${item.face}${mod}` as Move;
                    return (
                      <button
                        key={mv}
                        type="button"
                        onClick={() => previewGuideMove(mv)}
                        className={`flex-1 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${getMoveBadgeColor(
                          mv,
                        )}`}
                      >
                        {mv}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: Direction Rules (No suffix, ', 2) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5" />
          {isEn
            ? "2. Direction Symbols (X, X', X2) & The Golden Rule"
            : "2. Quy tắc chiều xoay (Không dấu, dấu ', số 2)"}
        </h3>

        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/35 p-3 text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
          <strong>{isEn ? 'Golden Rule: ' : 'Quy tắc vàng: '}</strong>
          {isEn
            ? 'Clockwise is ALWAYS measured as if you are looking directly at that face from outside the cube. That is why R turns the front edge UP, while L turns the front edge DOWN!'
            : 'Chiều kim đồng hồ luôn được tính như khi bạn ĐANG NHÌN THẲNG từ ngoài vào đúng mặt đó! Vì vậy R sẽ đẩy cạnh trước đi LÊN, còn L (nhìn từ bên trái) lại kéo cạnh trước đi XUỐNG.'}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="rounded-xl bg-sky-50 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-500/35 p-2.5">
            <div className="font-black text-sky-700 dark:text-sky-300">R / L / U / B (↻)</div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1">
              {isEn
                ? 'No symbol = turn 90° clockwise.'
                : 'Không dấu = xoay 90° cùng chiều kim đồng hồ.'}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/35 p-2.5">
            <div className="font-black text-amber-700 dark:text-amber-300">R' / L' / U' (↺)</div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1">
              {isEn
                ? "Apostrophe (Prime) = turn 90° counter-clockwise."
                : "Dấu phẩy (Prime) = xoay 90° ngược chiều kim đồng hồ."}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/35 p-2.5">
            <div className="font-black text-emerald-700 dark:text-emerald-300">L2 / U2 / R2 (↻180°)</div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1">
              {isEn
                ? 'Number 2 = turn 180° (half turn, either direction).'
                : 'Số 2 = xoay nửa vòng 180° (xoay chiều nào cũng như nhau).'}
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 4: Cube Anatomy & Glossary */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          {isEn ? '3. Cube Anatomy & Common Terms' : '3. Cấu tạo 26 viên & Thuật ngữ thường gặp'}
        </h3>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5">
            <div className="text-base font-black text-sky-600 dark:text-sky-400">6</div>
            <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
              {isEn ? 'Center Pieces' : 'Viên Tâm (1 màu)'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isEn ? 'Fixed axis, defines face color' : 'Cố định trục, quy định màu mặt'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5">
            <div className="text-base font-black text-emerald-600 dark:text-emerald-400">12</div>
            <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
              {isEn ? 'Edge Pieces' : 'Viên Cạnh (2 màu)'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isEn ? 'Between 2 centers' : 'Nằm giữa 2 tâm'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5">
            <div className="text-base font-black text-amber-600 dark:text-amber-400">8</div>
            <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
              {isEn ? 'Corner Pieces' : 'Viên Góc (3 màu)'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isEn ? 'At the 8 corners' : 'Nằm ở 8 đỉnh khối'}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          {glossaryItems.map((g) => (
            <div
              key={g.term}
              className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
            >
              <span className="font-bold text-slate-900 dark:text-slate-100">{g.term}: </span>
              <span className="text-slate-600 dark:text-slate-400">{g.def}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
