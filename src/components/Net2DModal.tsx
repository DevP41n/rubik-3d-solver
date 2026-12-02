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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {t.title}
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setNetModalOpen(false)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/30 text-sky-900 dark:bg-slate-800 dark:border-sky-400 dark:text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 dark:bg-slate-950/70 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded border border-slate-400/70 dark:border-black/30"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span>{colorName}</span>
                  <span
                    className={`px-1 rounded text-[10px] ${
                      count === 9
                        ? 'text-emerald-600 dark:text-emerald-300'
                        : count > 9
                        ? 'text-rose-600 dark:text-rose-400 font-bold'
                        : 'text-slate-500 dark:text-slate-400'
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                selectedColor === 'X'
                  ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/30 text-sky-800 dark:bg-slate-800 dark:border-sky-400 dark:text-sky-300'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 dark:bg-slate-950/70 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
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
                    <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {t.faces[face]}
                    </span>
                    <div className="grid grid-cols-3 gap-0.5 sm:gap-1 p-1 sm:p-1.5 rounded-xl bg-slate-200 dark:bg-slate-950 border border-slate-300 dark:border-slate-800">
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
                                : 'border-slate-400/80 dark:border-black/40'
                            }`}
                            style={{ backgroundColor: COLOR_META[color].hex }}
                          >
                            {locked && (
                              <Lock
                                className={`w-3 h-3 opacity-60 ${
                                  color === 'W' || color === 'Y' ? 'text-slate-900' : 'text-white'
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
            className={`rounded-xl px-3.5 py-2.5 text-xs border ${
              validation.valid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-500/35 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-500/40 dark:text-rose-200'
            }`}
          >
            {validation.valid
              ? t.validMsg
              : validation.issues.map((i) => `${i.title}: ${i.detail}`).join(' ')}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={undoPaint}
              disabled={paintHistory.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-200 transition cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              {tp.undo}
            </button>
            <button
              type="button"
              onClick={clearStickers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-200 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tp.clear}
            </button>
            <button
              type="button"
              onClick={resetSolved}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-200 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {tp.reset}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNetModalOpen(false)}
            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 transition cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
};
