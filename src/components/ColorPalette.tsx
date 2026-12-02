import React, { useState } from 'react';
import {
  ALL_MOVES,
  CENTER_INDICES,
  COLOR_META,
  DEFAULT_FACE_COLOR,
  FACE_ORDER,
  FaceName,
  SOLID_COLORS,
  getColorCounts,
  isCenterIndex,
} from '../core/cubeModel';
import { UI_TEXT } from '../i18n/translations';
import { WIZARD_FACES, WIZARD_LOCAL_SLOTS, WIZARD_SEQUENCE, useCubeStore } from '../store/useCubeStore';
import { SolverPicker } from './SolverPicker';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eraser,
  Grid2x2,
  Grid3x3,
  Lock,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Wand2,
  X,
} from 'lucide-react';

const FACE_ORDER_PAD: readonly FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const CENTER_PICKER_FACES: readonly FaceName[] = ['U', 'F', 'R', 'B', 'L', 'D'];

const FACE_NEIGHBORS: Record<
  FaceName,
  { top: FaceName; bottom: FaceName; left: FaceName; right: FaceName }
> = {
  U: { top: 'B', bottom: 'F', left: 'L', right: 'R' },
  F: { top: 'U', bottom: 'D', left: 'L', right: 'R' },
  R: { top: 'U', bottom: 'D', left: 'F', right: 'B' },
  B: { top: 'U', bottom: 'D', left: 'R', right: 'L' },
  L: { top: 'U', bottom: 'D', left: 'B', right: 'F' },
  D: { top: 'F', bottom: 'B', left: 'L', right: 'R' },
};

export const ColorPalette: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const cubeState = useCubeStore((s) => s.cubeState);
  const selectedColor = useCubeStore((s) => s.selectedColor);
  const lockCenters = useCubeStore((s) => s.lockCenters);
  const paintHistory = useCubeStore((s) => s.paintHistory);
  const validation = useCubeStore((s) => s.validation);
  const isSolving = useCubeStore((s) => s.isSolving);
  const solveError = useCubeStore((s) => s.solveError);
  const paintWizardActive = useCubeStore((s) => s.paintWizardActive);
  const paintWizardStep = useCubeStore((s) => s.paintWizardStep);

  const setSelectedColor = useCubeStore((s) => s.setSelectedColor);
  const toggleLockCenters = useCubeStore((s) => s.toggleLockCenters);
  const paintSticker = useCubeStore((s) => s.paintSticker);
  const undoPaint = useCubeStore((s) => s.undoPaint);
  const scrambleCube = useCubeStore((s) => s.scrambleCube);
  const clearStickers = useCubeStore((s) => s.clearStickers);
  const resetSolved = useCubeStore((s) => s.resetSolved);
  const setNetModalOpen = useCubeStore((s) => s.setNetModalOpen);
  const solveCurrentCube = useCubeStore((s) => s.solveCurrentCube);
  const enqueueManualMove = useCubeStore((s) => s.enqueueManualMove);
  const requestCameraView = useCubeStore((s) => s.requestCameraView);
  const startPaintWizard = useCubeStore((s) => s.startPaintWizard);
  const stopPaintWizard = useCubeStore((s) => s.stopPaintWizard);
  const paintWizardSetStep = useCubeStore((s) => s.paintWizardSetStep);
  const paintWizardSelectFace = useCubeStore((s) => s.paintWizardSelectFace);
  const paintWizardAssignColor = useCubeStore((s) => s.paintWizardAssignColor);

  const [showMovePad, setShowMovePad] = useState(false);
  const [paintTab, setPaintTab] = useState<'3d' | 'center'>('3d');
  const [activeCenterFace, setActiveCenterFace] = useState<FaceName>('U');

  const t = UI_TEXT[language].palette;
  const counts = getColorCounts(cubeState);
  const errorSet = new Set(validation.highlightedIndices);

  const handleSelectPaintTab = (tab: '3d' | 'center') => {
    setPaintTab(tab);
    if (tab === 'center') {
      requestCameraView(activeCenterFace);
    } else {
      requestCameraView('ISO');
    }
  };

  const handleSelectCenterFace = (face: FaceName) => {
    setActiveCenterFace(face);
    requestCameraView(face);
  };

  const renderEdgeHintBadge = (dirLabel: string, neighborFace: FaceName) => {
    const rawColor = cubeState[CENTER_INDICES[neighborFace]];
    const color = rawColor === 'X' ? DEFAULT_FACE_COLOR[neighborFace] : rawColor;
    const meta = COLOR_META[color];
    const colorName = language === 'en' ? meta.nameEn : meta.nameVi;
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300">
        <span className="text-slate-400 dark:text-slate-500">{dirLabel}:</span>
        <span
          className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
          style={{ backgroundColor: meta.hex }}
        />
        <span>{colorName}</span>
      </span>
    );
  };

  const activeSlot = WIZARD_SEQUENCE[paintWizardStep] ?? WIZARD_SEQUENCE[0];
  const activeFaceIdx = WIZARD_FACES.indexOf(activeSlot.face) + 1;
  const activeLocalSlotPos = WIZARD_LOCAL_SLOTS.indexOf(activeSlot.localSlot) + 1;
  const wizardFilledTotal = WIZARD_SEQUENCE.filter((item) => cubeState[item.faceletIndex] !== 'X').length;

  return (
    <div className="flex flex-col gap-4">
      {paintWizardActive ? (
        <div
          data-testid="paint-wizard-card"
          className="rounded-2xl bg-white dark:bg-slate-900/95 border-2 border-sky-400/70 dark:border-sky-500/60 p-3 sm:p-4 shadow-md dark:shadow-xl space-y-3 sm:space-y-3.5 transition-colors"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 text-sky-500" />
                {t.wizardTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  {t.wizardFaceProgress(activeFaceIdx, activeLocalSlotPos)}
                </span>{' '}
                — {t.wizardFaceHints[activeSlot.face]}
              </p>
            </div>

            <button
              type="button"
              onClick={stopPaintWizard}
              data-testid="wizard-exit-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              {t.wizardExit}
            </button>
          </div>

          {/* 6-Face Stepper Bar */}
          <div className="grid grid-cols-6 gap-1.5">
            {WIZARD_FACES.map((face) => {
              const faceSlots = WIZARD_SEQUENCE.filter((item) => item.face === face);
              const doneCount = faceSlots.filter((item) => cubeState[item.faceletIndex] !== 'X').length;
              const isCurrentFace = activeSlot.face === face;
              const centerColor = COLOR_META[DEFAULT_FACE_COLOR[face]].hex;
              return (
                <button
                  key={face}
                  type="button"
                  onClick={() => paintWizardSelectFace(face)}
                  className={`flex flex-col items-center py-1.5 px-1 rounded-xl border text-center transition cursor-pointer ${
                    isCurrentFace
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/30 dark:bg-sky-500/20 dark:border-sky-400'
                      : doneCount === 8
                      ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-500/40'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-400 dark:bg-slate-950/60 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/25"
                      style={{ backgroundColor: centerColor }}
                    />
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      {face}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {doneCount}/8
                  </span>
                </button>
              );
            })}
          </div>

          {/* Overall Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              <span>{t.wizardTotalProgress(wizardFilledTotal)}</span>
              <span>{Math.round((wizardFilledTotal / 48) * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-200"
                style={{ width: `${(wizardFilledTotal / 48) * 100}%` }}
              />
            </div>
          </div>

          {/* Mini 3x3 Active Face Grid + Quick 6 Color Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0">
              <div className="grid grid-cols-3 gap-1 w-[108px]">
                {Array.from({ length: 9 }, (_, localIdx) => {
                  const faceOffset = FACE_ORDER.indexOf(activeSlot.face) * 9;
                  const globalIdx = faceOffset + localIdx;
                  const cellColor = cubeState[globalIdx];
                  const isCenter = localIdx === 4;
                  const wizardItem = WIZARD_SEQUENCE.find((item) => item.faceletIndex === globalIdx);
                  const isTarget = wizardItem?.step === paintWizardStep;
                  return (
                    <button
                      key={localIdx}
                      type="button"
                      disabled={isCenter}
                      onClick={() => wizardItem && paintWizardSetStep(wizardItem.step, false)}
                      className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center transition ${
                        isCenter
                          ? 'opacity-85 cursor-default border-black/20'
                          : isTarget
                          ? 'border-sky-400 ring-2 ring-sky-400/50 scale-105 cursor-pointer'
                          : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 cursor-pointer'
                      }`}
                      style={{ backgroundColor: COLOR_META[cellColor].hex }}
                    >
                      {isCenter ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-900/50" />
                      ) : cellColor === 'X' ? (
                        <span className="text-[10px] font-bold text-white">
                          {isTarget ? '●' : ''}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 w-full space-y-2">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {t.wizardTapColor}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SOLID_COLORS.map((color, idx) => {
                  const meta = COLOR_META[color];
                  const colorLabel = language === 'en' ? meta.nameEn : meta.nameVi;
                  const count = counts[color];
                  return (
                    <button
                      key={color}
                      type="button"
                      data-testid={`wizard-color-${color}`}
                      onClick={() => paintWizardAssignColor(color)}
                      className="flex items-center justify-between gap-1.5 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-sky-50 hover:border-sky-400 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:hover:border-sky-400 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-4 h-4 rounded shrink-0 border border-black/25"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {idx + 1}. {colorLabel}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        {count}/9
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step Nav */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={paintWizardStep <= 0}
              onClick={() => paintWizardSetStep(paintWizardStep - 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.wizardPrev}
            </button>

            <button
              type="button"
              onClick={clearStickers}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.clear}
            </button>

            <button
              type="button"
              disabled={paintWizardStep >= WIZARD_SEQUENCE.length - 1}
              onClick={() => paintWizardSetStep(paintWizardStep + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              {t.wizardNext}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Color Picker Card with Flexible 2-Tab Switcher (Free 3D vs Center-Color 6 Faces) */
        <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg transition-colors">
        <div className="flex items-center justify-between mb-3 gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {paintTab === '3d' ? t.subtitle : t.centerTabSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleLockCenters}
            title={lockCenters ? t.lockTooltip : t.unlockTooltip}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer shrink-0 ${
              lockCenters
                ? 'bg-sky-50 border-sky-300 text-sky-700 dark:bg-sky-500/15 dark:border-sky-500/40 dark:text-sky-300'
                : 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
            }`}
          >
            {lockCenters ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {lockCenters ? t.lockCenters : t.unlockCenters}
          </button>
        </div>

        {/* Flexible 2-Tab Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 mb-3 rounded-xl bg-slate-100 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            data-testid="paint-tab-3d"
            onClick={() => handleSelectPaintTab('3d')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              paintTab === '3d'
                ? 'bg-white text-sky-700 shadow-sm dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tabFree3D}</span>
          </button>
          <button
            type="button"
            data-testid="paint-tab-center"
            onClick={() => handleSelectPaintTab('center')}
            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              paintTab === 'center'
                ? 'bg-white text-sky-700 shadow-sm dark:bg-sky-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tabByCenter}</span>
          </button>
        </div>

        {paintTab === '3d' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {SOLID_COLORS.map((color, idx) => {
              const meta = COLOR_META[color];
              const colorLabel = language === 'en' ? meta.nameEn : meta.nameVi;
              const count = counts[color];
              const isSelected = selectedColor === color;
              const badgeStyle =
                count === 9
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40'
                  : count > 9
                  ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40'
                  : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`group relative flex items-center justify-between gap-1.5 sm:gap-2 p-2 sm:p-2.5 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50/70 border-sky-500 ring-2 ring-sky-400/30 shadow-sm dark:bg-slate-800 dark:border-sky-400'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-400 dark:bg-slate-950/60 dark:border-slate-800 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span
                      className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg shrink-0 shadow-inner border border-slate-400/70 dark:border-black/30"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <div className="text-left min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {colorLabel}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {t.keyPrefix} {idx + 1}
                      </div>
                    </div>
                  </div>
                  <span className={`text-[10px] sm:text-[11px] font-bold px-1 sm:px-1.5 py-0.5 rounded-md border shrink-0 ${badgeStyle}`}>
                    {count}/9
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div data-testid="center-paint-panel" className="space-y-3">
            {/* 6 Face Cards Identified by Center Sticker Color */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {CENTER_PICKER_FACES.map((face) => {
                const faceOffset = FACE_ORDER.indexOf(face) * 9;
                const centerRaw = cubeState[CENTER_INDICES[face]];
                const centerColor = centerRaw === 'X' ? DEFAULT_FACE_COLOR[face] : centerRaw;
                const meta = COLOR_META[centerColor];
                const centerName = language === 'en' ? meta.nameEn : meta.nameVi;
                const filledOuter = [0, 1, 2, 3, 5, 6, 7, 8].filter(
                  (slot) => cubeState[faceOffset + slot] !== 'X',
                ).length;
                const isActive = activeCenterFace === face;

                return (
                  <button
                    key={face}
                    type="button"
                    data-testid={`center-face-btn-${face}`}
                    onClick={() => handleSelectCenterFace(face)}
                    className={`flex flex-col items-center p-1.5 rounded-xl border text-center transition cursor-pointer ${
                      isActive
                        ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/30 dark:bg-sky-500/20 dark:border-sky-400'
                        : filledOuter === 8
                        ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/35 dark:border-emerald-500/40'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-400 dark:bg-slate-950/60 dark:border-slate-800 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded border border-black/30 shrink-0"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span className="text-[11px] font-extrabold text-slate-900 dark:text-slate-100">
                        {face}
                      </span>
                    </div>
                    <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-full mt-0.5">
                      {centerName}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {filledOuter === 8 && <Check className="w-2.5 h-2.5 text-emerald-500" />}
                      {filledOuter}/8
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Compact Brush Palette Strip */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t.centerBrushLabel}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {SOLID_COLORS.map((color, idx) => {
                  const meta = COLOR_META[color];
                  const colorLabel = language === 'en' ? meta.nameEn : meta.nameVi;
                  const count = counts[color];
                  const isSelected = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      data-testid={`center-brush-${color}`}
                      onClick={() => setSelectedColor(color)}
                      title={`${idx + 1}. ${colorLabel} (${count}/9)`}
                      className={`flex flex-col items-center py-1.5 px-1 rounded-xl border transition cursor-pointer ${
                        isSelected
                          ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/35 dark:bg-slate-800 dark:border-sky-400'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-400 dark:bg-slate-950/60 dark:border-slate-800'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-md border border-slate-400/70 dark:border-black/30 shadow-inner"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span
                        className={`text-[10px] font-bold mt-1 ${
                          count === 9
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : count > 9
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {count}/9
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3x3 Interactive Center-Oriented Face Grid with Neighbor Compass Hints */}
            {(() => {
              const faceOffset = FACE_ORDER.indexOf(activeCenterFace) * 9;
              const neighbors = FACE_NEIGHBORS[activeCenterFace];
              const centerRaw = cubeState[CENTER_INDICES[activeCenterFace]];
              const centerFallback =
                centerRaw === 'X' ? DEFAULT_FACE_COLOR[activeCenterFace] : centerRaw;
              const centerMeta = COLOR_META[centerFallback];
              const centerColorName = language === 'en' ? centerMeta.nameEn : centerMeta.nameVi;
              const nextFace =
                CENTER_PICKER_FACES[
                  (CENTER_PICKER_FACES.indexOf(activeCenterFace) + 1) % CENTER_PICKER_FACES.length
                ];

              return (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <span
                        className="w-3.5 h-3.5 rounded border border-black/30"
                        style={{ backgroundColor: centerMeta.hex }}
                      />
                      <span>
                        {t.centerLabelPrefix} {centerColorName} ({activeCenterFace})
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => requestCameraView('ISO')}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-300 transition cursor-pointer"
                      >
                        {t.isoViewBtn}
                      </button>
                      <button
                        type="button"
                        data-testid="center-next-face-btn"
                        onClick={() => handleSelectCenterFace(nextFace)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 transition cursor-pointer"
                      >
                        {t.nextFaceBtn} ({nextFace})
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Compass + 3x3 Sticker Grid */}
                  <div className="flex flex-col items-center gap-2 py-1">
                    {renderEdgeHintBadge(t.edgeTop, neighbors.top)}

                    <div className="flex items-center justify-center gap-2 w-full">
                      <div className="hidden sm:flex justify-end flex-1">
                        {renderEdgeHintBadge(t.edgeLeft, neighbors.left)}
                      </div>

                      <div
                        data-testid="center-face-grid"
                        className="grid grid-cols-3 gap-1.5 p-2 rounded-2xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-inner"
                      >
                        {Array.from({ length: 9 }, (_, localIdx) => {
                          const globalIdx = faceOffset + localIdx;
                          const cellColor = cubeState[globalIdx];
                          const isCenter = isCenterIndex(globalIdx);
                          const isLocked = lockCenters && isCenter;
                          const isErr = errorSet.has(globalIdx);

                          return (
                            <button
                              key={localIdx}
                              type="button"
                              data-testid={`center-cell-${localIdx}`}
                              onClick={() => paintSticker(globalIdx)}
                              title={
                                isCenter
                                  ? `${t.centerTileBadge} (${COLOR_META[cellColor].shortLabel})`
                                  : `${activeCenterFace}#${localIdx + 1}`
                              }
                              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 flex items-center justify-center transition ${
                                isLocked
                                  ? 'cursor-default border-black/25'
                                  : isErr
                                  ? 'border-rose-500 ring-2 ring-rose-400/60 cursor-pointer hover:scale-[1.03]'
                                  : 'border-slate-400/50 dark:border-slate-700 hover:border-sky-400 cursor-pointer hover:scale-[1.03] active:scale-95'
                              }`}
                              style={{ backgroundColor: COLOR_META[cellColor].hex }}
                            >
                              {isCenter ? (
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-slate-900/65 text-white">
                                  {t.centerTileBadge}
                                </span>
                              ) : cellColor === 'X' ? (
                                <span className="text-xs font-bold text-slate-300">?</span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      <div className="hidden sm:flex justify-start flex-1">
                        {renderEdgeHintBadge(t.edgeRight, neighbors.right)}
                      </div>
                    </div>

                    <div className="flex sm:hidden items-center gap-2">
                      {renderEdgeHintBadge(t.edgeLeft, neighbors.left)}
                      {renderEdgeHintBadge(t.edgeRight, neighbors.right)}
                    </div>

                    {renderEdgeHintBadge(t.edgeBottom, neighbors.bottom)}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Eraser & 2D Net Trigger */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedColor('X')}
            className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              selectedColor === 'X'
                ? 'bg-sky-50 border-sky-500 text-sky-700 ring-2 ring-sky-400/30 dark:bg-slate-800 dark:border-sky-400 dark:text-sky-300'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 dark:bg-slate-950/60 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            {t.eraser} ({counts.X})
          </button>

          <button
            type="button"
            onClick={() => setNetModalOpen(true)}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:border-indigo-500/40 dark:text-indigo-200 transition cursor-pointer"
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            {t.openNet2D}
          </button>
        </div>

        {/* Guided 6-Face Paint Wizard Trigger */}
        <button
          type="button"
          onClick={startPaintWizard}
          data-testid="start-wizard-btn"
          className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:border-sky-500/40 dark:text-sky-200 transition cursor-pointer"
        >
          <Wand2 className="w-3.5 h-3.5" />
          {t.wizardStartBtn}
        </button>

        {/* Quick Actions */}
        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={undoPaint}
            disabled={paintHistory.length === 0}
            className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none text-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            {t.undo}
          </button>
          <button
            type="button"
            onClick={scrambleCube}
            className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            {t.scramble}
          </button>
          <button
            type="button"
            onClick={clearStickers}
            className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clear}
          </button>
          <button
            type="button"
            onClick={resetSolved}
            className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.reset}
          </button>
        </div>
      </div>
      )}

      {/* Live Validation Feedback */}
      <div
        className={`rounded-2xl border p-3.5 transition ${
          validation.valid
            ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/35 dark:border-emerald-500/35'
            : 'bg-rose-50 border-rose-200 dark:bg-rose-950/35 dark:border-rose-500/40'
        }`}
      >
        {validation.valid ? (
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                {t.validTitle}
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
                {t.validDesc}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              {validation.issues.map((issue) => (
                <div key={issue.code}>
                  <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                    {issue.title}
                  </p>
                  <p className="text-xs text-rose-700 dark:text-rose-200/80 mt-0.5 leading-relaxed">
                    {issue.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 5-Method Solve Selector & CTA */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.algorithmLabel}
        </div>

        <SolverPicker />

        <button
          type="button"
          disabled={!validation.valid || isSolving}
          onClick={() => void solveCurrentCube()}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 dark:disabled:from-slate-800 dark:disabled:to-slate-800 dark:disabled:text-slate-500 text-white shadow-lg shadow-sky-500/20 disabled:shadow-none transition cursor-pointer disabled:cursor-not-allowed"
        >
          <Sparkles className="w-4 h-4" />
          {isSolving ? t.solving : t.solveNow}
        </button>

        {solveError && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{solveError}</p>}
      </div>

      {/* Collapsible 18-Move Manual Rotation Pad */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-none">
        <button
          type="button"
          onClick={() => setShowMovePad((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
        >
          <span>{t.movePadToggle}</span>
          {showMovePad ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showMovePad && (
          <div className="p-3 pt-1.5 grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-1.5 border-t border-slate-200 dark:border-slate-800/80">
            {FACE_ORDER_PAD.map((face) => {
              const movesForFace = ALL_MOVES.filter((m) => m[0] === face);
              return (
                <div key={face} className="flex flex-col gap-1">
                  {movesForFace.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => enqueueManualMove(m)}
                      className="py-2 sm:py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-sky-100 hover:text-sky-700 border border-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-sky-500/20 dark:hover:text-sky-300 dark:border-slate-700/80 dark:text-slate-200 transition cursor-pointer"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
