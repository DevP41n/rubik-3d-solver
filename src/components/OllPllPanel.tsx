import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  COLOR_META,
  CubeState,
  FACELETS,
  Move,
  StickerColor,
  parseMoveSequence,
} from '../core/cubeModel';
import { createLearningSolvedCube } from '../core/learningLessons';
import {
  F2L_CASES,
  F2L_CATEGORIES,
  F2lCase,
  F2lCategory,
  LastLayerKind,
  OLL_CASES,
  OLL_CATEGORIES,
  OllCase,
  OllCategory,
  PLL_CASES,
  PLL_CATEGORIES,
  PllCase,
  PllCategory,
  PllSwapArrow,
  computeF2lDiagram,
  computeOllDiagram,
  computePllDiagram,
  getInverseSetupMoves,
} from '../core/ollPllCatalog';
import { UI_TEXT } from '../i18n/translations';
import { PlaybackSpeed, useCubeStore } from '../store/useCubeStore';
import { playSuccessChime } from '../utils/soundEffects';
import {
  Award,
  Box,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Dices,
  Dumbbell,
  Eye,
  Filter,
  Flame,
  Hand,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';

const SPEEDS: readonly PlaybackSpeed[] = [0.1, 0.5, 1, 2];
const PRACTICE_MOVES: readonly Move[] = [
  'U', "U'", 'R', "R'", 'F', "F'",
  'D', "D'", 'L', "L'", 'B', "B'",
];
const MASTERED_STORAGE_KEY = 'rubik-ollpll-mastered-v1';
const SOLVED_LEARNING_CUBE = createLearningSolvedCube();

function loadMasteredIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(MASTERED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveMasteredIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MASTERED_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

function isCaseObjectiveSolved(kind: LastLayerKind, state: CubeState): boolean {
  for (let i = 0; i < 54; i++) {
    if (FACELETS[i].pos[1] <= 0 && state[i] !== SOLVED_LEARNING_CUBE[i]) {
      return false;
    }
  }
  if (kind === 'f2l') return true;
  for (let i = 0; i < 9; i++) {
    if (state[i] !== 'Y') return false;
  }
  if (kind === 'oll') return true;
  return state.every((col, i) => col === SOLVED_LEARNING_CUBE[i]);
}

function polyPoints(pts: readonly [number, number][]): string {
  return pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

function buildIsoStickerQuad(
  ox: number,
  oy: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  row: number,
  col: number,
  inset = 0.1,
): string {
  const c0 = col + inset;
  const c1 = col + 1 - inset;
  const r0 = row + inset;
  const r1 = row + 1 - inset;
  return polyPoints([
    [ox + ux * c0 + vx * r0, oy + uy * c0 + vy * r0],
    [ox + ux * c1 + vx * r0, oy + uy * c1 + vy * r0],
    [ox + ux * c1 + vx * r1, oy + uy * c1 + vy * r1],
    [ox + ux * c0 + vx * r1, oy + uy * c0 + vy * r1],
  ]);
}

const F2lDiagramSvg: React.FC<{ alg: string; size?: number }> = React.memo(({ alg, size = 64 }) => {
  const data = useMemo(() => computeF2lDiagram(alg), [alg]);
  // Isometric origin at center junction UFR (44, 44)
  const cx = 44;
  const cy = 44;
  const vLx = -9.6;
  const vLy = -5.5;
  const vRx = 9.6;
  const vRy = -5.5;
  const vDy = 11.2;

  const getFill = (c: StickerColor) => COLOR_META[c].hex;
  const getStroke = (c: StickerColor) => COLOR_META[c].borderHex;

  return (
    <svg viewBox="0 0 88 88" width={size} height={size} className="shrink-0 select-none" aria-hidden="true">
      {/* U Face (row 0..2 Back->Front, col 0..2 Left->Right) */}
      {data.u.map((colVal, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return (
          <polygon
            key={`fu-${idx}`}
            points={buildIsoStickerQuad(
              cx + 3 * vRx + 3 * vLx,
              cy + 3 * vRy + 3 * vLy,
              -vLx,
              -vLy,
              -vRx,
              -vRy,
              row,
              col,
            )}
            fill={getFill(colVal)}
            stroke={getStroke(colVal)}
            strokeWidth={0.65}
          />
        );
      })}
      {/* F Face (Left parallelogram in iso view) */}
      {data.f.map((colVal, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return (
          <polygon
            key={`ff-${idx}`}
            points={buildIsoStickerQuad(
              cx + 3 * vLx,
              cy + 3 * vLy,
              -vLx,
              -vLy,
              0,
              vDy,
              row,
              col,
            )}
            fill={getFill(colVal)}
            stroke={getStroke(colVal)}
            strokeWidth={0.65}
          />
        );
      })}
      {/* R Face (Right parallelogram in iso view) */}
      {data.r.map((colVal, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return (
          <polygon
            key={`fr-${idx}`}
            points={buildIsoStickerQuad(cx, cy, vRx, vRy, 0, vDy, row, col)}
            fill={getFill(colVal)}
            stroke={getStroke(colVal)}
            strokeWidth={0.65}
          />
        );
      })}
    </svg>
  );
});
F2lDiagramSvg.displayName = 'F2lDiagramSvg';

const OllDiagramSvg: React.FC<{ alg: string; size?: number }> = React.memo(({ alg, size = 64 }) => {
  const data = useMemo(() => computeOllDiagram(alg), [alg]);
  const cell = 18;
  const gap = 2;
  const gridStart = 10;
  const stickerFill = (on: boolean) => (on ? '#facc15' : '#334155');
  const stripFill = (on: boolean) => (on ? '#facc15' : '#1e293b');

  return (
    <svg viewBox="0 0 78 78" width={size} height={size} className="shrink-0 select-none" aria-hidden="true">
      {data.topRowB.map((on, i) => (
        <rect key={`b-${i}`} x={gridStart + i * (cell + gap)} y={2} width={cell} height={5} rx={1.5} fill={stripFill(on)} />
      ))}
      {data.topRowF.map((on, i) => (
        <rect key={`f-${i}`} x={gridStart + i * (cell + gap)} y={71} width={cell} height={5} rx={1.5} fill={stripFill(on)} />
      ))}
      {data.topRowL.map((on, i) => (
        <rect key={`l-${i}`} x={2} y={gridStart + i * (cell + gap)} width={5} height={cell} rx={1.5} fill={stripFill(on)} />
      ))}
      {data.topRowR.map((on, i) => (
        <rect key={`r-${i}`} x={71} y={gridStart + i * (cell + gap)} width={5} height={cell} rx={1.5} fill={stripFill(on)} />
      ))}
      {data.uMask.map((on, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return (
          <rect
            key={`u-${idx}`}
            x={gridStart + col * (cell + gap)}
            y={gridStart + row * (cell + gap)}
            width={cell}
            height={cell}
            rx={3}
            fill={stickerFill(on)}
            stroke={on ? '#ca8a04' : '#475569'}
            strokeWidth={0.8}
          />
        );
      })}
    </svg>
  );
});
OllDiagramSvg.displayName = 'OllDiagramSvg';

function getUCellCenter(uIdx: number): [number, number] {
  const row = Math.floor(uIdx / 3);
  const col = uIdx % 3;
  return [10 + col * 20 + 9, 10 + row * 20 + 9];
}

const PllDiagramSvg: React.FC<{ alg: string; size?: number; showArrows?: boolean }> = React.memo(
  ({ alg, size = 64, showArrows = true }) => {
    const data = useMemo(() => computePllDiagram(alg), [alg]);
    const cell = 18;
    const gap = 2;
    const pad = 10;

    const getHex = (c: StickerColor) => COLOR_META[c].hex;

    const shortenSegment = (x1: number, y1: number, x2: number, y2: number, trim = 4.5) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      return {
        sx: x1 + ux * trim,
        sy: y1 + uy * trim,
        ex: x2 - ux * trim,
        ey: y2 - uy * trim,
      };
    };

    const markerPrefix = useMemo(() => alg.replace(/[^A-Za-z0-9]/g, '').slice(0, 12), [alg]);

    return (
      <svg viewBox="0 0 78 78" width={size} height={size} className="shrink-0 select-none" aria-hidden="true">
        <defs>
          <marker id={`arr-c-${markerPrefix}`} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#0f172a" />
          </marker>
          <marker id={`arr-e-${markerPrefix}`} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#2563eb" />
          </marker>
        </defs>

        {data.sideB.map((col, i) => (
          <rect key={`sb-${i}`} x={pad + i * (cell + gap)} y={2} width={cell} height={5.5} rx={1.5} fill={getHex(col)} />
        ))}
        {data.sideF.map((col, i) => (
          <rect key={`sf-${i}`} x={pad + i * (cell + gap)} y={70.5} width={cell} height={5.5} rx={1.5} fill={getHex(col)} />
        ))}
        {data.sideL.map((col, i) => (
          <rect key={`sl-${i}`} x={2} y={pad + i * (cell + gap)} width={5.5} height={cell} rx={1.5} fill={getHex(col)} />
        ))}
        {data.sideR.map((col, i) => (
          <rect key={`sr-${i}`} x={70.5} y={pad + i * (cell + gap)} width={5.5} height={cell} rx={1.5} fill={getHex(col)} />
        ))}

        {Array.from({ length: 9 }, (_, idx) => {
          const row = Math.floor(idx / 3);
          const col = idx % 3;
          return (
            <rect
              key={`pu-${idx}`}
              x={pad + col * (cell + gap)}
              y={pad + row * (cell + gap)}
              width={cell}
              height={cell}
              rx={3}
              fill="#fde047"
              stroke="#ca8a04"
              strokeWidth={0.7}
            />
          );
        })}

        {showArrows &&
          data.arrows.map((arrow: PllSwapArrow, idx: number) => {
            const [x1, y1] = getUCellCenter(arrow.from);
            const [x2, y2] = getUCellCenter(arrow.to);
            const { sx, sy, ex, ey } = shortenSegment(x1, y1, x2, y2, 4.2);
            const color = arrow.kind === 'corner' ? '#0f172a' : '#2563eb';
            const markerId = arrow.kind === 'corner' ? `arr-c-${markerPrefix}` : `arr-e-${markerPrefix}`;
            return (
              <line
                key={`pa-${idx}`}
                x1={sx}
                y1={sy}
                x2={ex}
                y2={ey}
                stroke={color}
                strokeWidth={2}
                strokeLinecap="round"
                markerEnd={`url(#${markerId})`}
                markerStart={arrow.bidirectional ? `url(#${markerId})` : undefined}
              />
            );
          })}
      </svg>
    );
  },
);
PllDiagramSvg.displayName = 'PllDiagramSvg';

type CfopCase = F2lCase | OllCase | PllCase;

const CaseThumbnail: React.FC<{ kind: LastLayerKind; alg: string; size?: number }> = ({
  kind,
  alg,
  size = 64,
}) => {
  if (kind === 'f2l') return <F2lDiagramSvg alg={alg} size={size} />;
  if (kind === 'oll') return <OllDiagramSvg alg={alg} size={size} />;
  return <PllDiagramSvg alg={alg} size={size} showArrows />;
};

export const OllPllPanel: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const cubeState = useCubeStore((s) => s.cubeState);
  const soundEnabled = useCubeStore((s) => s.soundEnabled);
  const solutionMoves = useCubeStore((s) => s.solutionMoves);
  const playbackIndex = useCubeStore((s) => s.playbackIndex);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const playbackSpeed = useCubeStore((s) => s.playbackSpeed);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);

  const openOllPllCase = useCubeStore((s) => s.openOllPllCase);
  const enqueueManualMove = useCubeStore((s) => s.enqueueManualMove);
  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const jumpToStep = useCubeStore((s) => s.jumpToStep);
  const setPlaybackSpeed = useCubeStore((s) => s.setPlaybackSpeed);

  const [kind, setKind] = useState<LastLayerKind>('f2l');
  const [selectedF2lId, setSelectedF2lId] = useState<string>('f2l-1');
  const [selectedOllId, setSelectedOllId] = useState<string>('oll-1');
  const [selectedPllId, setSelectedPllId] = useState<string>('pll-aa');
  const [detailSubMode, setDetailSubMode] = useState<'formula' | 'practice'>('formula');
  const [playbackRole, setPlaybackRole] = useState<'solve' | 'setup'>('solve');

  const [searchQuery, setSearchQuery] = useState('');
  const [f2lCategory, setF2lCategory] = useState<F2lCategory | 'all'>('all');
  const [ollCategory, setOllCategory] = useState<OllCategory | 'all'>('all');
  const [pllCategory, setPllCategory] = useState<PllCategory | 'all'>('all');
  const [onlyTwoLook, setOnlyTwoLook] = useState(false);
  const [onlyUnlearned, setOnlyUnlearned] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(() => loadMasteredIds());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const t = UI_TEXT[language].ollpll;
  const tp = UI_TEXT[language].playback;
  const isEn = language === 'en';

  const activeCase: CfopCase = useMemo(() => {
    if (kind === 'f2l') return F2L_CASES.find((c) => c.id === selectedF2lId) ?? F2L_CASES[0];
    if (kind === 'oll') return OLL_CASES.find((c) => c.id === selectedOllId) ?? OLL_CASES[0];
    return PLL_CASES.find((c) => c.id === selectedPllId) ?? PLL_CASES[0];
  }, [kind, selectedF2lId, selectedOllId, selectedPllId]);

  const activeAlgMoves = useMemo<Move[]>(() => parseMoveSequence(activeCase.mainAlg), [activeCase.mainAlg]);
  const activeSetupMoves = useMemo<Move[]>(() => getInverseSetupMoves(activeCase.mainAlg), [activeCase.mainAlg]);
  const setupAlgString = useMemo(() => activeSetupMoves.join(' '), [activeSetupMoves]);

  // Sync the 3D cube to the active case whenever activeCase or detailSubMode changes
  useEffect(() => {
    setPlaybackRole('solve');
    openOllPllCase(activeSetupMoves, detailSubMode === 'practice' ? [] : activeAlgMoves, false, false);
  }, [activeSetupMoves, activeAlgMoves, detailSubMode, openOllPllCase]);

  const isPracticeSolved = useMemo(
    () => detailSubMode === 'practice' && isCaseObjectiveSolved(kind, cubeState),
    [detailSubMode, kind, cubeState],
  );

  const prevSolvedRef = useRef(false);
  useEffect(() => {
    if (isPracticeSolved && !prevSolvedRef.current) {
      playSuccessChime(soundEnabled);
    }
    prevSolvedRef.current = isPracticeSolved;
  }, [isPracticeSolved, soundEnabled]);

  const filterList = <T extends CfopCase>(items: readonly T[], activeCat: string): T[] => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((c) => {
      if (activeCat !== 'all' && c.category !== activeCat) return false;
      if (onlyTwoLook && !c.isTwoLook) return false;
      if (onlyUnlearned && masteredIds.has(c.id)) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.nameVi.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.mainAlg.toLowerCase().includes(q) ||
        (c.speedAlg?.toLowerCase().includes(q) ?? false)
      );
    });
  };

  const visibleCases = useMemo(() => {
    if (kind === 'f2l') {
      return filterList(F2L_CASES, f2lCategory).sort((a, b) => a.number - b.number);
    }
    if (kind === 'oll') {
      return filterList(OLL_CASES, ollCategory).sort((a, b) => a.number - b.number);
    }
    return filterList(PLL_CASES, pllCategory).sort((a, b) => a.code.localeCompare(b.code));
  }, [kind, searchQuery, f2lCategory, ollCategory, pllCategory, onlyTwoLook, onlyUnlearned, masteredIds]);

  const allCasesOfKind = kind === 'f2l' ? F2L_CASES : kind === 'oll' ? OLL_CASES : PLL_CASES;
  const activeCount = allCasesOfKind.length;
  const activeMastered = useMemo(
    () => allCasesOfKind.filter((c) => masteredIds.has(c.id)).length,
    [allCasesOfKind, masteredIds],
  );
  const progressPct = Math.round((activeMastered / activeCount) * 100);

  const selectCaseById = (id: string) => {
    if (kind === 'f2l') setSelectedF2lId(id);
    else if (kind === 'oll') setSelectedOllId(id);
    else setSelectedPllId(id);
  };

  const toggleMastered = (id: string) => {
    setMasteredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveMasteredIds(next);
      return next;
    });
  };

  const pickRandomCase = (markCurrentMastered = false) => {
    if (markCurrentMastered) {
      setMasteredIds((prev) => {
        const next = new Set(prev);
        next.add(activeCase.id);
        saveMasteredIds(next);
        return next;
      });
    }
    const pool = visibleCases.length > 0 ? visibleCases : allCasesOfKind;
    const candidates = pool.length > 1 ? pool.filter((c) => c.id !== activeCase.id) : pool;
    const unlearnedFirst = candidates.filter((c) => !masteredIds.has(c.id));
    const source = unlearnedFirst.length > 0 ? unlearnedFirst : candidates;
    const chosen = source[Math.floor(Math.random() * source.length)];
    if (chosen) selectCaseById(chosen.id);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1500);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const handleSelectKind = (nextKind: LastLayerKind) => {
    setKind(nextKind);
    setSearchQuery('');
  };

  const handleRunSolveDemo = () => {
    if (playbackRole === 'solve' && solutionMoves.length > 0) {
      if (playbackIndex >= activeAlgMoves.length && !isPlaying) {
        openOllPllCase(activeSetupMoves, activeAlgMoves, true, false);
        return;
      }
      togglePlay();
      return;
    }
    setPlaybackRole('solve');
    openOllPllCase(activeSetupMoves, activeAlgMoves, true, false);
  };

  const handleRunSetupFromSolved = () => {
    if (playbackRole === 'setup' && solutionMoves.length > 0 && playbackIndex < activeSetupMoves.length) {
      togglePlay();
      return;
    }
    setPlaybackRole('setup');
    openOllPllCase(activeSetupMoves, activeAlgMoves, true, true);
  };

  const handleResetCase = () => {
    setPlaybackRole('solve');
    openOllPllCase(activeSetupMoves, detailSubMode === 'practice' ? [] : activeAlgMoves, false, false);
  };

  const isMastered = masteredIds.has(activeCase.id);
  const activeTimelineMoves = playbackRole === 'setup' ? activeSetupMoves : activeAlgMoves;

  return (
    <div className="flex flex-col gap-3.5" data-testid="ollpll-panel">
      {/* Top Switcher + Progress Card */}
      <div className="studio-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
            <button
              type="button"
              data-testid="switch-f2l"
              onClick={() => handleSelectKind('f2l')}
              className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer ${
                kind === 'f2l'
                  ? 'bg-[#007AFF] text-white shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{t.f2lTabLabel}</span>
            </button>
            <button
              type="button"
              data-testid="switch-oll"
              onClick={() => handleSelectKind('oll')}
              className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer ${
                kind === 'oll'
                  ? 'bg-[#007AFF] text-white shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t.ollTabLabel}</span>
            </button>
            <button
              type="button"
              data-testid="switch-pll"
              onClick={() => handleSelectKind('pll')}
              className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer ${
                kind === 'pll'
                  ? 'bg-[#007AFF] text-white shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.pllTabLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Award className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              {t.masteredLabel}:{' '}
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {activeMastered}/{activeCount}
              </span>
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Search + Filter + Random Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="ollpll-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs bg-zinc-100/90 dark:bg-[#0D0F12] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.clearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="filter-twolook"
            onClick={() => setOnlyTwoLook((v) => !v)}
            className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              onlyTwoLook
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                : 'bg-zinc-100/80 border-zinc-200 text-zinc-600 dark:bg-[#0D0F12] dark:border-zinc-800 dark:text-zinc-400'
            }`}
          >
            <Flame className="w-3 h-3" />
            <span>{t.twoLookFilter}</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyUnlearned((v) => !v)}
            className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              onlyUnlearned
                ? 'bg-[#007AFF]/12 border-[#007AFF]/40 text-[#007AFF] dark:text-blue-400'
                : 'bg-zinc-100/80 border-zinc-200 text-zinc-600 dark:bg-[#0D0F12] dark:border-zinc-800 dark:text-zinc-400'
            }`}
          >
            <Filter className="w-3 h-3" />
            <span>{t.unlearnedFilter}</span>
          </button>

          <button
            type="button"
            data-testid="random-case-btn"
            onClick={() => pickRandomCase(false)}
            className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-500/12 border border-indigo-500/35 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>{t.randomCaseBtn}</span>
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => {
              if (kind === 'f2l') setF2lCategory('all');
              else if (kind === 'oll') setOllCategory('all');
              else setPllCategory('all');
            }}
            className={`btn-tactile px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 ${
              (kind === 'f2l' ? f2lCategory : kind === 'oll' ? ollCategory : pllCategory) === 'all'
                ? 'bg-[#111113] text-white border-[#111113] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                : 'bg-zinc-100/80 text-zinc-600 border-zinc-200 dark:bg-[#0D0F12] dark:text-zinc-400 dark:border-zinc-800'
            }`}
          >
            {t.allCategories} ({activeCount})
          </button>
          {kind === 'f2l' &&
            F2L_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`cat-f2l-${cat.id}`}
                onClick={() => setF2lCategory(cat.id)}
                className={`btn-tactile px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 ${
                  f2lCategory === cat.id
                    ? 'bg-[#111113] text-white border-[#111113] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                    : 'bg-zinc-100/80 text-zinc-600 border-zinc-200 dark:bg-[#0D0F12] dark:text-zinc-400 dark:border-zinc-800'
                }`}
              >
                {isEn ? cat.labelEn : cat.labelVi}
              </button>
            ))}
          {kind === 'oll' &&
            OLL_CATEGORIES.map((cat) => {
              const count = OLL_CASES.filter((c) => c.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`cat-oll-${cat.id}`}
                  onClick={() => setOllCategory(cat.id)}
                  className={`btn-tactile px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 ${
                    ollCategory === cat.id
                      ? 'bg-[#111113] text-white border-[#111113] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                      : 'bg-zinc-100/80 text-zinc-600 border-zinc-200 dark:bg-[#0D0F12] dark:text-zinc-400 dark:border-zinc-800'
                  }`}
                >
                  {isEn ? cat.labelEn : cat.labelVi} ({count})
                </button>
              );
            })}
          {kind === 'pll' &&
            PLL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`cat-pll-${cat.id}`}
                onClick={() => setPllCategory(cat.id)}
                className={`btn-tactile px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap border cursor-pointer shrink-0 ${
                  pllCategory === cat.id
                    ? 'bg-[#111113] text-white border-[#111113] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                    : 'bg-zinc-100/80 text-zinc-600 border-zinc-200 dark:bg-[#0D0F12] dark:text-zinc-400 dark:border-zinc-800'
                }`}
              >
                {isEn ? cat.labelEn : cat.labelVi}
              </button>
            ))}
        </div>
      </div>

      {/* Selected Case Detail Inspector */}
      <div className="studio-card p-3.5 sm:p-4 space-y-3" data-testid="ollpll-detail-card">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-zinc-950/90 border border-zinc-800 shrink-0 shadow-inner">
            <CaseThumbnail kind={kind} alg={activeCase.mainAlg} size={80} />
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-[#007AFF] text-white">
                  {activeCase.code}
                </span>
                {activeCase.isTwoLook && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                    {kind === 'f2l' ? (isEn ? 'Basic' : 'Cơ bản') : '2-Look'}
                  </span>
                )}
                {'probability' in activeCase && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {activeCase.probability}
                  </span>
                )}
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {activeAlgMoves.length} {t.movesUnit}
                </span>
              </div>

              <button
                type="button"
                data-testid="toggle-mastered-btn"
                onClick={() => toggleMastered(activeCase.id)}
                className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  isMastered
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                    : 'bg-zinc-100 border-zinc-200 text-zinc-600 hover:text-zinc-900 dark:bg-[#0D0F12] dark:border-zinc-800 dark:text-zinc-300'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isMastered ? t.masteredBtn : t.markMasteredBtn}</span>
              </button>
            </div>

            <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-zinc-50 leading-snug">
              {isEn ? activeCase.nameEn : activeCase.nameVi}
            </h3>

            {/* Sub-Mode Switcher: Setup & Formula vs Interactive Practice */}
            <div className="inline-flex p-0.5 rounded-lg bg-black/[0.045] dark:bg-white/[0.06] border border-black/10 dark:border-white/10">
              <button
                type="button"
                data-testid="submode-formula"
                onClick={() => setDetailSubMode('formula')}
                className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  detailSubMode === 'formula'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Wrench className="w-3 h-3" />
                <span>{t.modeFormulaTab}</span>
              </button>
              <button
                type="button"
                data-testid="submode-practice"
                onClick={() => setDetailSubMode('practice')}
                className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  detailSubMode === 'practice'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Dumbbell className="w-3 h-3" />
                <span>{t.modePracticeTab}</span>
              </button>
            </div>
          </div>
        </div>

        {detailSubMode === 'formula' ? (
          <div className="space-y-2.5">
            {/* 1. SETUP FROM SOLVED CUBE BOX */}
            <div
              data-testid="ollpll-setup-box"
              className="p-2.5 rounded-xl bg-emerald-500/8 dark:bg-emerald-500/10 border border-emerald-500/25 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {t.setupTitle}
                </span>
                <button
                  type="button"
                  data-testid="ollpll-setup-play-btn"
                  onClick={handleRunSetupFromSolved}
                  className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>{t.setupPlayBtn}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/80 dark:bg-[#0D0F12]/90 border border-emerald-500/20">
                <code data-testid="ollpll-setup-alg" className="text-xs sm:text-[13px] font-mono font-bold text-emerald-700 dark:text-emerald-300 break-all">
                  {setupAlgString}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('setup', setupAlgString)}
                  className="btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'setup' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'setup' ? t.copied : t.copy}</span>
                </button>
              </div>
            </div>

            {/* 2. SOLVE FORMULA BOX */}
            <div className="p-2.5 rounded-xl bg-[#007AFF]/6 dark:bg-[#0A84FF]/10 border border-[#007AFF]/25 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-[#007AFF] dark:text-[#60A5FA]">
                  {t.solveTitle}
                </span>
                <button
                  type="button"
                  data-testid="ollpll-play-btn"
                  onClick={handleRunSolveDemo}
                  className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#007AFF] hover:bg-[#0066DD] text-white shadow-sm cursor-pointer"
                >
                  {isPlaying && playbackRole === 'solve' ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>
                    {isPlaying && playbackRole === 'solve'
                      ? tp.pause
                      : playbackRole === 'solve' && playbackIndex >= activeAlgMoves.length
                      ? t.replayBtn
                      : t.playBtn}
                  </span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/80 dark:bg-[#0D0F12]/90 border border-[#007AFF]/20">
                <code className="text-xs sm:text-[13px] font-mono font-bold text-[#007AFF] dark:text-[#60A5FA] break-all">
                  {activeCase.triggers}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('main', activeCase.triggers)}
                  className="btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'main' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'main' ? t.copied : t.copy}</span>
                </button>
              </div>

              {activeCase.speedAlg && activeCase.speedAlg !== activeCase.mainAlg && (
                <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mr-1.5">
                      {t.speedNotationLabel}:
                    </span>
                    <code className="text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100 break-all">
                      {activeCase.speedAlg}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('speed', activeCase.speedAlg!)}
                    className="btn-tactile inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'speed' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              )}
            </div>

            {/* 3. UNIFIED 3D PLAYBACK TRANSPORT & STEP CHIPS */}
            <div className="p-2.5 rounded-xl studio-inset space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      playbackRole === 'setup'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[#007AFF]/15 text-[#007AFF] dark:text-[#60A5FA]'
                    }`}
                  >
                    {playbackRole === 'setup' ? t.setupRunningBadge : t.solveRunningBadge}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="ollpll-step-back"
                    onClick={stepBackward}
                    disabled={playbackIndex <= 0 || !!activeAnimation}
                    title={isEn ? 'Step backward' : 'Lùi 1 bước'}
                    className="btn-tactile p-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    disabled={solutionMoves.length === 0}
                    className="btn-tactile p-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    data-testid="ollpll-step-fwd"
                    onClick={stepForward}
                    disabled={playbackIndex >= solutionMoves.length || !!activeAnimation}
                    title={isEn ? 'Step forward' : 'Tiến 1 bước'}
                    className="btn-tactile p-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="ollpll-reset-case"
                    onClick={handleResetCase}
                    disabled={!!activeAnimation}
                    title={t.resetCase}
                    className="btn-tactile p-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <span className="mx-0.5 text-zinc-300 dark:text-zinc-700">|</span>
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setPlaybackSpeed(sp)}
                      className={`btn-tactile px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                        playbackSpeed === sp
                          ? 'bg-[#111113] text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                      }`}
                    >
                      x{sp}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {activeTimelineMoves.map((mv, idx) => {
                  const done = idx < playbackIndex;
                  const current = idx === playbackIndex;
                  return (
                    <button
                      key={`${playbackRole}-${mv}-${idx}`}
                      type="button"
                      onClick={() => jumpToStep(idx)}
                      disabled={!!activeAnimation}
                      className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        current
                          ? 'bg-[#007AFF] text-white ring-2 ring-[#007AFF]/35'
                          : done
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:border-[#007AFF]'
                      }`}
                    >
                      {mv}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* INTERACTIVE PRACTICE SOLVE PAD */
          <div className="p-3 rounded-xl studio-inset space-y-2.5" data-testid="ollpll-practice-box">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-zinc-600 dark:text-zinc-300">{t.practiceHint}</p>
              <button
                type="button"
                onClick={handleResetCase}
                className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.resetCase}</span>
              </button>
            </div>

            {isPracticeSolved && (
              <div
                data-testid="practice-solved-banner"
                className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {t.practiceSolvedTitle}
                </span>
                <button
                  type="button"
                  onClick={() => pickRandomCase(true)}
                  className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>{t.practiceMarkAndNext}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-6 gap-1.5">
              {PRACTICE_MOVES.map((mv) => (
                <button
                  key={mv}
                  type="button"
                  data-testid={`practice-move-${mv}`}
                  onClick={() => enqueueManualMove(mv)}
                  className="btn-tactile py-1.5 rounded-lg font-mono text-xs font-bold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:border-[#007AFF] cursor-pointer"
                >
                  {mv}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Recognition & Fingertrick Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl studio-inset space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-zinc-800 dark:text-zinc-200">
              <Eye className="w-3.5 h-3.5 text-[#007AFF]" />
              <span>{t.recognitionTitle}</span>
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {isEn ? activeCase.recognitionEn : activeCase.recognitionVi}
            </p>
          </div>

          <div className="p-2.5 rounded-xl studio-inset space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-zinc-800 dark:text-zinc-200">
              <Hand className="w-3.5 h-3.5 text-emerald-500" />
              <span>{t.fingertrickTitle}</span>
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {isEn ? activeCase.fingertrickEn : activeCase.fingertrickVi}
            </p>
          </div>
        </div>

        {activeCase.altAlgs && activeCase.altAlgs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
            <span className="font-semibold text-zinc-500 dark:text-zinc-400">{t.altAlgsLabel}:</span>
            {activeCase.altAlgs.map((alt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleCopy(`alt-${idx}`, alt)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-[#007AFF] cursor-pointer"
                title={t.copy}
              >
                <span>{alt}</span>
                {copiedKey === `alt-${idx}` && <Check className="w-3 h-3 text-emerald-500" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Case Grid Selector */}
      <div className="studio-card p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.catalogGridTitle} ({visibleCases.length})
          </h4>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.tapToPreviewHint}</span>
        </div>

        {visibleCases.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">{t.emptyResults}</p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[380px] overflow-y-auto pr-0.5">
            {visibleCases.map((item) => {
              const selected = item.id === activeCase.id;
              const learned = masteredIds.has(item.id);
              const moveCount = parseMoveSequence(item.mainAlg).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`case-card-${item.id}`}
                  onClick={() => selectCaseById(item.id)}
                  className={`btn-tactile relative flex flex-col items-center gap-1.5 p-2 rounded-xl border text-center cursor-pointer transition-all ${
                    selected
                      ? 'bg-[#007AFF]/12 border-[#007AFF] ring-1 ring-[#007AFF]/40 dark:bg-[#0A84FF]/18'
                      : 'bg-zinc-50/80 border-zinc-200/90 hover:border-zinc-400 dark:bg-[#0D0F12]/90 dark:border-zinc-800 dark:hover:border-zinc-600'
                  }`}
                >
                  {learned && (
                    <span className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                  <div className="p-1 rounded-lg bg-zinc-950 border border-zinc-800">
                    <CaseThumbnail kind={kind} alg={item.mainAlg} size={46} />
                  </div>
                  <div className="w-full min-w-0">
                    <div className="flex items-center justify-center gap-1">
                      <span className="text-[11px] font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {item.code}
                      </span>
                      <span className="text-[9px] font-mono text-zinc-500 dark:text-zinc-400">
                        · {moveCount}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                      {isEn ? item.nameEn : item.nameVi}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
