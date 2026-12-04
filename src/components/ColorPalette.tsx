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
import { CameraScannerPanel, FACE_NEIGHBORS } from './CameraScannerPanel';
import { SolverPicker } from './SolverPicker';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eraser,
  Grid2x2,
  Grid3x3,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Trash2,
  Undo2,
  Unlock,
  Wand2,
  X,
} from 'lucide-react';

const FACE_ORDER_PAD: readonly FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const CENTER_PICKER_FACES: readonly FaceName[] = ['U', 'F', 'R', 'B', 'L', 'D'];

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
  const [paintTab, setPaintTab] = useState<'3d' | 'center' | 'camera'>('3d');
  const [activeCenterFace, setActiveCenterFace] = useState<FaceName>('U');

  const t = UI_TEXT[language].palette;
  const counts = getColorCounts(cubeState);
  const errorSet = new Set(validation.highlightedIndices);

  const handleSelectPaintTab = (tab: '3d' | 'center' | 'camera') => {
    setPaintTab(tab);
    if (tab === 'center' || tab === 'camera') {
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
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-[#0D0F12] border border-zinc-200 dark:border-zinc-800 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
        <span className="text-zinc-400 dark:text-zinc-500">{dirLabel}:</span>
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
    <div className="flex flex-col gap-3.5">
      {paintWizardActive ? (
        <div
          data-testid="paint-wizard-card"
          className="studio-card border-[#0066FF]/60 dark:border-blue-500/60 p-3.5 sm:p-4 space-y-3.5 transition-colors"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 text-[#0066FF] dark:text-blue-400" />
                {t.wizardTitle}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                <span className="font-semibold text-[#0066FF] dark:text-blue-400 font-mono">
                  {t.wizardFaceProgress(activeFaceIdx, activeLocalSlotPos)}
                </span>{' '}
                — {t.wizardFaceHints[activeSlot.face]}
              </p>
            </div>

            <button
              type="button"
              onClick={stopPaintWizard}
              data-testid="wizard-exit-btn"
              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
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
                  className={`btn-tactile flex flex-col items-center py-1.5 px-1 rounded-lg border text-center cursor-pointer ${
                    isCurrentFace
                      ? 'bg-[#0066FF]/10 border-[#0066FF] dark:bg-blue-500/15 dark:border-blue-500'
                      : doneCount === 8
                      ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/35 dark:border-emerald-500/40'
                      : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:border-zinc-800 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/25"
                      style={{ backgroundColor: centerColor }}
                    />
                    <span className="text-xs font-mono font-extrabold text-zinc-950 dark:text-zinc-100">
                      {face}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {doneCount}/8
                  </span>
                </button>
              );
            })}
          </div>

          {/* Overall Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mb-1 tabular-nums">
              <span>{t.wizardTotalProgress(wizardFilledTotal)}</span>
              <span>{Math.round((wizardFilledTotal / 48) * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-[#0066FF] transition-all duration-200"
                style={{ width: `${(wizardFilledTotal / 48) * 100}%` }}
              />
            </div>
          </div>

          {/* Mini 3x3 Active Face Grid + Quick 6 Color Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="p-2 rounded-xl bg-zinc-100 dark:bg-[#0D0F12] border border-zinc-200 dark:border-zinc-800 shrink-0">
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
                      className={`w-8 h-8 rounded-md border-2 flex items-center justify-center transition ${
                        isCenter
                          ? 'opacity-85 cursor-default border-black/20'
                          : isTarget
                          ? 'border-[#0066FF] ring-2 ring-[#0066FF]/40 scale-105 cursor-pointer'
                          : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 cursor-pointer'
                      }`}
                      style={{ backgroundColor: COLOR_META[cellColor].hex }}
                    >
                      {isCenter ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-900/50" />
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
              <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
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
                      className="btn-tactile flex items-center justify-between gap-1.5 px-2 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 hover:border-[#0066FF] dark:bg-[#0D0F12] dark:hover:border-blue-500 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-4 h-4 rounded shrink-0 border border-black/25"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {idx + 1}. {colorLabel}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono font-bold text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                        {count}/9
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step Nav */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              disabled={paintWizardStep <= 0}
              onClick={() => paintWizardSetStep(paintWizardStep - 1)}
              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t.wizardPrev}
            </button>

            <button
              type="button"
              onClick={clearStickers}
              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.clear}
            </button>

            <button
              type="button"
              disabled={paintWizardStep >= WIZARD_SEQUENCE.length - 1}
              onClick={() => paintWizardSetStep(paintWizardStep + 1)}
              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              {t.wizardNext}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Unified Color Picker Workbench (2-Tab Switcher + Tools + Live Validation) */
        <div className="studio-card divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
          <div className="p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">{t.title}</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {paintTab === '3d'
                    ? t.subtitle
                    : paintTab === 'center'
                    ? t.centerTabSubtitle
                    : t.cameraTabSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleLockCenters}
                title={lockCenters ? t.lockTooltip : t.unlockTooltip}
                className={`btn-tactile inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 ${
                  lockCenters
                    ? 'bg-zinc-100 border-zinc-200 text-zinc-700 dark:bg-[#181B21] dark:border-zinc-700 dark:text-zinc-200'
                    : 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                }`}
              >
                {lockCenters ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                {lockCenters ? t.lockCenters : t.unlockCenters}
              </button>
            </div>

            {/* macOS Segmented Switcher: Free 3D | By Center | Camera Scan */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.05] dark:bg-black/35 border border-black/[0.08] dark:border-white/[0.07]">
              <button
                type="button"
                data-testid="paint-tab-3d"
                onClick={() => handleSelectPaintTab('3d')}
                className={`btn-tactile inline-flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  paintTab === '3d'
                    ? 'bg-white text-[#111113] shadow-sm dark:bg-[#2C2D35] dark:text-white border border-black/10 dark:border-white/12'
                    : 'text-[#575860] hover:text-[#111113] dark:text-[#9898A2] dark:hover:text-white border border-transparent'
                }`}
              >
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tabFree3D}</span>
              </button>
              <button
                type="button"
                data-testid="paint-tab-center"
                onClick={() => handleSelectPaintTab('center')}
                className={`btn-tactile inline-flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  paintTab === 'center'
                    ? 'bg-white text-[#111113] shadow-sm dark:bg-[#2C2D35] dark:text-white border border-black/10 dark:border-white/12'
                    : 'text-[#575860] hover:text-[#111113] dark:text-[#9898A2] dark:hover:text-white border border-transparent'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tabByCenter}</span>
              </button>
              <button
                type="button"
                data-testid="paint-tab-camera"
                onClick={() => handleSelectPaintTab('camera')}
                className={`btn-tactile inline-flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  paintTab === 'camera'
                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white shadow-sm border border-transparent'
                    : 'text-[#575860] hover:text-[#111113] dark:text-[#9898A2] dark:hover:text-white border border-transparent'
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.tabCamera}</span>
              </button>
            </div>

            {paintTab === '3d' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                {SOLID_COLORS.map((color, idx) => {
                  const meta = COLOR_META[color];
                  const colorLabel = language === 'en' ? meta.nameEn : meta.nameVi;
                  const count = counts[color];
                  const isSelected = selectedColor === color;
                  const badgeStyle =
                    count === 9
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35'
                      : count > 9
                      ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35'
                      : 'bg-black/[0.05] text-[#575860] border-black/10 dark:bg-white/[0.06] dark:text-[#9898A2] dark:border-white/10';

                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`btn-tactile group relative flex items-center justify-between gap-1.5 sm:gap-2 p-2 sm:p-2.5 rounded-xl border cursor-pointer ${
                        isSelected
                          ? 'bg-white border-[#007AFF] ring-1 ring-[#007AFF]/35 dark:bg-white/[0.09] dark:border-[#0A84FF] dark:ring-[#0A84FF]/40 shadow-sm'
                          : 'bg-white/60 border-black/10 hover:border-black/20 dark:bg-white/[0.03] dark:border-white/[0.07] dark:hover:border-white/18'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <span
                          className="swatch-cap w-5 h-5 sm:w-6 sm:h-6 rounded-md shrink-0 border border-black/15 dark:border-black/40"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <div className="text-left min-w-0">
                          <div className="text-xs font-semibold text-[#111113] dark:text-[#F5F5F7] truncate">
                            {colorLabel}
                          </div>
                          <div className="text-[10px] font-mono text-[#575860] dark:text-[#9898A2]">
                            {t.keyPrefix} {idx + 1}
                          </div>
                        </div>
                      </div>
                      <span className={`text-[10px] sm:text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border shrink-0 tabular-nums ${badgeStyle}`}>
                        {count}/9
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : paintTab === 'center' ? (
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
                        className={`btn-tactile flex flex-col items-center p-1.5 rounded-lg border text-center cursor-pointer ${
                          isActive
                            ? 'bg-[#0066FF]/8 border-[#0066FF] dark:bg-blue-500/15 dark:border-blue-500'
                            : filledOuter === 8
                            ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-500/40'
                            : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:border-zinc-800 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="w-3.5 h-3.5 rounded border border-black/30 shrink-0"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <span className="text-[11px] font-mono font-extrabold text-zinc-950 dark:text-zinc-100">
                            {face}
                          </span>
                        </div>
                        <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-300 truncate max-w-full mt-0.5">
                          {centerName}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {filledOuter === 8 && <Check className="w-2.5 h-2.5 text-emerald-500" />}
                          {filledOuter}/8
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Brush Palette Strip */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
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
                          className={`btn-tactile flex flex-col items-center py-1.5 px-1 rounded-lg border cursor-pointer ${
                            isSelected
                              ? 'bg-[#0066FF]/10 border-[#0066FF] dark:bg-blue-500/15 dark:border-blue-500'
                              : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:border-zinc-800 dark:hover:border-zinc-700'
                          }`}
                        >
                          <span
                            className="swatch-cap w-5 h-5 rounded border border-zinc-400/60 dark:border-black/40"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <span
                            className={`text-[10px] font-mono font-bold mt-1 tabular-nums ${
                              count === 9
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : count > 9
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-zinc-600 dark:text-zinc-300'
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
                    <div className="studio-inset p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          <span
                            className="w-3.5 h-3.5 rounded border border-black/30"
                            style={{ backgroundColor: centerMeta.hex }}
                          />
                          <span>
                            {t.centerLabelPrefix} {centerColorName} (<span className="font-mono">{activeCenterFace}</span>)
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => requestCameraView('ISO')}
                            className="btn-tactile px-2 py-1 rounded-md text-[11px] font-semibold bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 dark:bg-[#14171D] dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300 cursor-pointer"
                          >
                            {t.isoViewBtn}
                          </button>
                          <button
                            type="button"
                            data-testid="center-next-face-btn"
                            onClick={() => handleSelectCenterFace(nextFace)}
                            className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#0066FF] hover:bg-[#1D74FF] text-white cursor-pointer"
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
                            className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-zinc-200/80 dark:bg-[#14171D] border border-zinc-300 dark:border-zinc-800"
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
                                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg border-2 flex items-center justify-center transition ${
                                    isLocked
                                      ? 'cursor-default border-black/25'
                                      : isErr
                                      ? 'border-rose-500 ring-2 ring-rose-400/60 cursor-pointer hover:scale-[1.03]'
                                      : 'border-zinc-400/50 dark:border-zinc-700 hover:border-[#0066FF] cursor-pointer hover:scale-[1.03] active:scale-95'
                                  }`}
                                  style={{ backgroundColor: COLOR_META[cellColor].hex }}
                                >
                                  {isCenter ? (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-zinc-950/70 text-white">
                                      {t.centerTileBadge}
                                    </span>
                                  ) : cellColor === 'X' ? (
                                    <span className="text-xs font-bold text-zinc-400">?</span>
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
            ) : (
              <CameraScannerPanel
                activeFace={activeCenterFace}
                onSelectFace={handleSelectCenterFace}
                renderEdgeHintBadge={renderEdgeHintBadge}
              />
            )}

            {/* Eraser, 2D Net & Wizard Trigger */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedColor('X')}
                className={`btn-tactile inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  selectedColor === 'X'
                    ? 'bg-[#111113] border-[#111113] text-[#F4F4F0] dark:bg-[#F4F4F0] dark:border-[#F4F4F0] dark:text-[#111113]'
                    : 'bg-[#FAF9F6] border-[#DCD9D0] text-[#111113] hover:border-[#9E9B92] dark:bg-[#111114] dark:border-[#26262B] dark:text-[#E4E4E0] dark:hover:border-[#3A3A42]'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                {t.eraser} ({counts.X})
              </button>

              <button
                type="button"
                onClick={() => setNetModalOpen(true)}
                className="btn-tactile inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#FAF9F6] hover:bg-[#EAE8E1] border border-[#DCD9D0] text-[#111113] dark:bg-[#18181C] dark:hover:bg-[#222227] dark:border-[#2E2E35] dark:text-[#F4F4F0] cursor-pointer"
              >
                <Grid2x2 className="w-3.5 h-3.5 text-[#575652] dark:text-[#9B9A94]" />
                {t.openNet2D}
              </button>
            </div>

            <button
              type="button"
              onClick={startPaintWizard}
              data-testid="start-wizard-btn"
              className="btn-tactile w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#FAF9F6] hover:bg-[#EAE8E1] border border-[#DCD9D0] text-[#111113] dark:bg-[#111114] dark:hover:bg-[#1A1A1F] dark:border-[#26262B] dark:text-[#E4E4E0] cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#FF4D00]" />
              {t.wizardStartBtn}
            </button>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={undoPaint}
                disabled={paintHistory.length === 0}
                className="btn-tactile inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 disabled:pointer-events-none text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                {t.undo}
              </button>
              <button
                type="button"
                onClick={scrambleCube}
                className="btn-tactile inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                {t.scramble}
              </button>
              <button
                type="button"
                onClick={clearStickers}
                className="btn-tactile inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.clear}
              </button>
              <button
                type="button"
                onClick={resetSolved}
                className="btn-tactile inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.reset}
              </button>
            </div>
          </div>

          {/* Live Validation Footer Strip inside Paint Workbench */}
          <div
            className={`px-3.5 sm:px-4 py-3 ${
              validation.valid
                ? 'bg-emerald-50/70 dark:bg-emerald-950/20'
                : 'bg-rose-50/70 dark:bg-rose-950/25'
            }`}
          >
            {validation.valid ? (
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                    {t.validTitle}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
                    {t.validDesc}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {validation.issues.map((issue) => (
                    <div key={issue.code}>
                      <p className="text-xs sm:text-sm font-semibold text-rose-950 dark:text-rose-200">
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
        </div>
      )}

      {/* 5-Method Solve Selector, Primary CTA & Collapsible 18-Move Pad */}
      <div className="studio-card divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
        <div className="p-3.5 sm:p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.algorithmLabel}
          </div>

          <SolverPicker />

          <button
            type="button"
            disabled={!validation.valid || isSolving}
            onClick={() => void solveCurrentCube()}
            className="btn-tactile btn-primary-studio w-full inline-flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#2997FF] text-white disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 cursor-pointer disabled:cursor-not-allowed"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isSolving ? t.solving : t.solveNow}
          </button>

          {solveError && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{solveError}</p>}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowMovePad((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900/70 transition cursor-pointer"
          >
            <span>{t.movePadToggle}</span>
            {showMovePad ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showMovePad && (
            <div className="p-3 pt-1.5 grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-1.5 border-t border-zinc-200 dark:border-zinc-800">
              {FACE_ORDER_PAD.map((face) => {
                const movesForFace = ALL_MOVES.filter((m) => m[0] === face);
                return (
                  <div key={face} className="flex flex-col gap-1">
                    {movesForFace.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => enqueueManualMove(m)}
                        className="btn-tactile py-2 sm:py-1.5 rounded-md font-mono text-xs font-bold bg-zinc-100 hover:bg-[#0066FF]/10 hover:text-[#0066FF] border border-zinc-200 text-zinc-800 dark:bg-[#0D0F12] dark:hover:bg-blue-500/15 dark:hover:text-blue-400 dark:border-zinc-800 dark:text-zinc-200 cursor-pointer"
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
    </div>
  );
};
