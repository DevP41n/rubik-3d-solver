import React from 'react';
import {
  COLOR_META,
  FACE_ORDER,
  FaceName,
  SOLID_COLORS,
  getColorCounts,
  isCenterIndex,
} from '../core/cubeModel';
import { UI_TEXT } from '../i18n/translations';
import { useCubeStore } from '../store/useCubeStore';
import { Eraser, Lock, RotateCcw, Trash2, Undo2, X } from 'lucide-react';

const FACE_NET_GRID: Record<FaceName, { row: number; col: number }> = {
  U: { row: 0, col: 1 },
  L: { row: 1, col: 0 },
  F: { row: 1, col: 1 },
  R: { row: 1, col: 2 },
  B: { row: 1, col: 3 },
  D: { row: 2, col: 1 },
};

export const Net2DModal: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const isNetModalOpen = useCubeStore((s) => s.isNetModalOpen);
  const cubeState = useCubeStore((s) => s.cubeState);
  const selectedColor = useCubeStore((s) => s.selectedColor);
  const lockCenters = useCubeStore((s) => s.lockCenters);
  const validation = useCubeStore((s) => s.validation);
  const paintHistory = useCubeStore((s) => s.paintHistory);

  const setNetModalOpen = useCubeStore((s) => s.setNetModalOpen);
  const setSelectedColor = useCubeStore((s) => s.setSelectedColor);
  const paintSticker = useCubeStore((s) => s.paintSticker);
  const undoPaint = useCubeStore((s) => s.undoPaint);
  const clearStickers = useCubeStore((s) => s.clearStickers);
  const resetSolved = useCubeStore((s) => s.resetSolved);

  if (!isNetModalOpen) return null;

  const t = UI_TEXT[language].net2d;
  const tp = UI_TEXT[language].palette;
  const counts = getColorCounts(cubeState);
  const errorSet = new Set(validation.highlightedIndices);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-zinc-950/60 dark:bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl studio-card overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
              {t.title}
            </h3>
            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setNetModalOpen(false)}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800 btn-tactile cursor-pointer shrink-0"
            aria-label={t.closeLabel}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 sm:p-5 overflow-y-auto space-y-3 sm:space-y-4">
          {/* Palette Strip */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {SOLID_COLORS.map((color) => {
              const meta = COLOR_META[color];
              const colorName = language === 'en' ? meta.nameEn : meta.nameVi;
              const count = counts[color];
              const isSelected = selectedColor === color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold btn-tactile cursor-pointer ${
                    isSelected
                      ? 'bg-[#0066FF]/[0.09] border-[#0066FF] text-zinc-950 dark:bg-blue-500/15 dark:border-blue-400 dark:text-white'
                      : 'bg-[var(--studio-subtle)] border-zinc-200 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded border border-zinc-400/70 dark:border-black/40"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span>{colorName}</span>
                  <span
                    className={`px-1 rounded text-[10px] font-mono tabular-nums ${
                      count === 9
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : count > 9
                        ? 'text-rose-600 dark:text-rose-400 font-bold'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {count}/9
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setSelectedColor('X')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold btn-tactile cursor-pointer ${
                selectedColor === 'X'
                  ? 'bg-[#0066FF]/[0.09] border-[#0066FF] text-[#0066FF] dark:bg-blue-500/15 dark:border-blue-400 dark:text-blue-300'
                  : 'bg-[var(--studio-subtle)] border-zinc-200 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              {t.empty}
            </button>
          </div>

          {/* 4x3 Cross Net Grid */}
          <div className="flex justify-center overflow-x-auto py-1 sm:py-2">
            <div className="grid grid-cols-4 grid-rows-3 gap-1.5 min-[400px]:gap-2.5 sm:gap-3">
              {FACE_ORDER.map((face, faceIdx) => {
                const pos = FACE_NET_GRID[face];
                const offset = faceIdx * 9;
                return (
                  <div
                    key={face}
                    style={{ gridRowStart: pos.row + 1, gridColumnStart: pos.col + 1 }}
                    className="flex flex-col items-center gap-1"
                  >
                    <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {t.faces[face]}
                    </span>
                    <div className="grid grid-cols-3 gap-0.5 sm:gap-1 p-1 sm:p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                      {Array.from({ length: 9 }).map((_, localIdx) => {
                        const globalIdx = offset + localIdx;
                        const color = cubeState[globalIdx];
                        const locked = lockCenters && isCenterIndex(globalIdx);
                        const hasErr = errorSet.has(globalIdx);
                        const colorName =
                          language === 'en' ? COLOR_META[color].nameEn : COLOR_META[color].nameVi;
                        return (
                          <button
                            key={globalIdx}
                            type="button"
                            onClick={() => paintSticker(globalIdx)}
                            title={`${face}${localIdx + 1}: ${colorName}`}
                            className={`relative w-[20px] h-[20px] min-[400px]:w-7 min-[400px]:h-7 sm:w-9 sm:h-9 rounded sm:rounded-md border transition flex items-center justify-center ${
                              locked ? 'cursor-not-allowed' : 'cursor-pointer hover:scale-105'
                            } ${
                              hasErr
                                ? 'ring-2 ring-rose-500 border-rose-500'
                                : 'border-zinc-400/80 dark:border-black/40'
                            }`}
                            style={{ backgroundColor: COLOR_META[color].hex }}
                          >
                            {locked && (
                              <Lock
                                className={`w-3 h-3 opacity-60 ${
                                  color === 'W' || color === 'Y' ? 'text-zinc-900' : 'text-white'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Validation Summary */}
          <div
            className={`rounded-lg px-3.5 py-2.5 text-xs border ${
              validation.valid
                ? 'bg-emerald-500/[0.08] border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-500/[0.08] border-rose-500/35 text-rose-800 dark:text-rose-200'
            }`}
          >
            {validation.valid
              ? t.validMsg
              : validation.issues.map((i) => `${i.title}: ${i.detail}`).join(' ')}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-5 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-[var(--studio-subtle)]">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={undoPaint}
              disabled={paintHistory.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 border border-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:border-zinc-800 dark:text-zinc-200 btn-tactile cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              {tp.undo}
            </button>
            <button
              type="button"
              onClick={clearStickers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:border-zinc-800 dark:text-zinc-200 btn-tactile cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tp.clear}
            </button>
            <button
              type="button"
              onClick={resetSolved}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:border-zinc-800 dark:text-zinc-200 btn-tactile cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {tp.reset}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNetModalOpen(false)}
            className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#0066FF] hover:bg-[#1D74FF] text-white btn-tactile cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
};
