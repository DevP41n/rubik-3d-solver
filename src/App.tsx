import React, { Suspense, useEffect, useState } from 'react';
import { FaceName, Move, SOLID_COLORS } from './core/cubeModel';
import { UI_TEXT } from './i18n/translations';
import { AppMode, useCubeStore } from './store/useCubeStore';
import { ColorPalette } from './components/ColorPalette';
import {
  BookOpenText,
  Box,
  ChevronDown,
  ChevronUp,
  Cpu,
  GraduationCap,
  Languages,
  Moon,
  Palette,
  Pin,
  PinOff,
  PlayCircle,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';

const RubikScene = React.lazy(() =>
  import('./scene/RubikScene').then((m) => ({ default: m.RubikScene })),
);
const Net2DModal = React.lazy(() =>
  import('./components/Net2DModal').then((m) => ({ default: m.Net2DModal })),
);
const PlaybackBar = React.lazy(() =>
  import('./components/PlaybackBar').then((m) => ({ default: m.PlaybackBar })),
);
const LearningPanel = React.lazy(() =>
  import('./components/LearningPanel').then((m) => ({ default: m.LearningPanel })),
);
const GuidePanel = React.lazy(() =>
  import('./components/GuidePanel').then((m) => ({ default: m.GuidePanel })),
);
const TimerPanel = React.lazy(() =>
  import('./components/TimerPanel').then((m) => ({ default: m.TimerPanel })),
);

const SceneSkeleton: React.FC = () => (
  <div className="w-full h-full min-h-[210px] sm:min-h-[340px] rounded-2xl bg-slate-200/70 dark:bg-slate-900/80 border border-slate-300/70 dark:border-slate-800 flex items-center justify-center animate-pulse">
    <Box className="w-8 h-8 text-sky-500/60" />
  </div>
);

const PanelSkeleton: React.FC = () => (
  <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-6 space-y-3 animate-pulse">
    <div className="h-5 w-44 rounded bg-slate-200 dark:bg-slate-800" />
    <div className="h-24 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60" />
    <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60" />
  </div>
);

export const App: React.FC = () => {
  const mode = useCubeStore((s) => s.mode);
  const solverReady = useCubeStore((s) => s.solverReady);
  const language = useCubeStore((s) => s.language);
  const theme = useCubeStore((s) => s.theme);
  const soundEnabled = useCubeStore((s) => s.soundEnabled);
  const paintWizardActive = useCubeStore((s) => s.paintWizardActive);
  const paintWizardStep = useCubeStore((s) => s.paintWizardStep);
  const isCubeFullscreen = useCubeStore((s) => s.isCubeFullscreen);

  const initSolverWorker = useCubeStore((s) => s.initSolverWorker);
  const setMode = useCubeStore((s) => s.setMode);
  const setSelectedColor = useCubeStore((s) => s.setSelectedColor);
  const paintWizardAssignColor = useCubeStore((s) => s.paintWizardAssignColor);
  const paintWizardSetStep = useCubeStore((s) => s.paintWizardSetStep);
  const stopPaintWizard = useCubeStore((s) => s.stopPaintWizard);
  const enqueueManualMove = useCubeStore((s) => s.enqueueManualMove);
  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const toggleLanguage = useCubeStore((s) => s.toggleLanguage);
  const toggleTheme = useCubeStore((s) => s.toggleTheme);
  const toggleSound = useCubeStore((s) => s.toggleSound);
  const setCubeFullscreen = useCubeStore((s) => s.setCubeFullscreen);

  const [isMobileCubePinned, setIsMobileCubePinned] = useState(true);
  const [isMobileCubeCollapsed, setIsMobileCubeCollapsed] = useState(false);

  const t = UI_TEXT[language];

  useEffect(() => {
    initSolverWorker();
  }, [initSolverWorker]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Lock background page scroll while 3D fullscreen overlay is open
  useEffect(() => {
    if (!isCubeFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isCubeFullscreen]);

  // Keyboard shortcuts across Paint, Solve, and Learn modes
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Escape' && isCubeFullscreen) {
        e.preventDefault();
        setCubeFullscreen(false);
        return;
      }

      if (mode === 'timer') {
        return;
      }

      if (mode === 'paint' && ['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (paintWizardActive) {
          paintWizardAssignColor(SOLID_COLORS[idx]);
        } else {
          setSelectedColor(SOLID_COLORS[idx]);
        }
        return;
      }

      if (mode === 'paint' && paintWizardActive) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          paintWizardSetStep(paintWizardStep + 1);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          paintWizardSetStep(paintWizardStep - 1);
          return;
        }
        if (e.key === 'Escape') {
          stopPaintWizard();
          return;
        }
        return;
      }

      if (e.key === ' ' && (mode === 'solve' || mode === 'learn' || mode === 'guide')) {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (e.key === 'ArrowRight' && (mode === 'solve' || mode === 'learn' || mode === 'guide')) {
        stepForward();
        return;
      }
      if (e.key === 'ArrowLeft' && (mode === 'solve' || mode === 'learn' || mode === 'guide')) {
        stepBackward();
        return;
      }

      const upper = e.key.toUpperCase();
      if (['U', 'R', 'F', 'D', 'L', 'B'].includes(upper)) {
        const face = upper as FaceName;
        const move: Move = e.shiftKey ? `${face}'` : face;
        enqueueManualMove(move);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    mode,
    isCubeFullscreen,
    paintWizardActive,
    paintWizardStep,
    setCubeFullscreen,
    setSelectedColor,
    paintWizardAssignColor,
    paintWizardSetStep,
    stopPaintWizard,
    enqueueManualMove,
    togglePlay,
    stepForward,
    stepBackward,
  ]);

  const navTabs: { id: AppMode; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    { id: 'paint', label: t.tabs.paint, mobileLabel: t.mobileTabs.paint, icon: <Palette className="w-4 h-4" /> },
    { id: 'solve', label: t.tabs.solve, mobileLabel: t.mobileTabs.solve, icon: <PlayCircle className="w-4 h-4" /> },
    { id: 'learn', label: t.tabs.learn, mobileLabel: t.mobileTabs.learn, icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'guide', label: t.tabs.guide, mobileLabel: t.mobileTabs.guide, icon: <BookOpenText className="w-4 h-4" /> },
    { id: 'timer', label: t.tabs.timer, mobileLabel: t.mobileTabs.timer, icon: <Timer className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Box className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate sm:overflow-visible sm:whitespace-nowrap">
                <span>Rubik 3D Solver</span>
                <span className="hidden min-[410px]:inline"> &amp; Trainer</span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block lg:hidden 2xl:block truncate">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          {/* Desktop Inline Mode Tabs */}
          <nav className="hidden lg:flex items-center gap-0.5 2xl:gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0">
            {navTabs.map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2 2xl:px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white dark:text-slate-950 shadow'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Worker pill + Sound + Language toggle + Theme toggle */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              className="flex xl:hidden items-center justify-center p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              title={solverReady ? t.workerReady : t.workerLoading}
              aria-label={solverReady ? t.workerReady : t.workerLoading}
            >
              <Cpu
                className={`w-3.5 h-3.5 ${
                  solverReady ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500 animate-pulse'
                }`}
              />
            </div>
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
              <Cpu
                className={`w-3.5 h-3.5 ${
                  solverReady ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500 animate-pulse'
                }`}
              />
              <span className={solverReady ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}>
                {solverReady ? t.workerReady : t.workerLoading}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? t.soundMuteTooltip : t.soundUnmuteTooltip}
              aria-label={soundEnabled ? t.soundMuteTooltip : t.soundUnmuteTooltip}
              data-testid="sound-toggle-btn"
              className="inline-flex items-center justify-center p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-800 dark:text-slate-200 transition cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              title={t.langTooltip}
              aria-label={t.langTooltip}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-800 dark:text-slate-200 transition cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-sky-500" />
              <span>{language.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.themeToLight : t.themeToDark}
              aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
              className="inline-flex items-center justify-center p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-800 dark:text-slate-200 transition cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Split Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-2 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-start">
        {/* 3D Interactive Cube Viewport */}
        <section
          className={
            isCubeFullscreen
              ? 'fixed inset-0 z-50 h-dvh w-screen bg-slate-100 dark:bg-slate-950 p-2 sm:p-4 pb-safe flex flex-col'
              : `lg:col-span-7 xl:col-span-7 flex flex-col gap-1.5 ${
                  isMobileCubePinned && !isMobileCubeCollapsed
                    ? 'sticky top-[49px] sm:top-[58px] z-20 -mx-3 px-3 pt-1 pb-1.5 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-sm sm:mx-0 sm:px-0 lg:bg-transparent lg:backdrop-blur-none lg:p-0'
                    : ''
                } lg:h-[calc(100vh-110px)] lg:sticky lg:top-[76px]`
          }
        >
          <div
            className={
              isCubeFullscreen
                ? 'w-full flex-1 min-h-0 h-full'
                : `w-full ${
                    isMobileCubeCollapsed
                      ? 'h-0 overflow-hidden opacity-0 pointer-events-none lg:h-full lg:opacity-100 lg:pointer-events-auto'
                      : 'h-[248px] sm:h-[340px] lg:h-full'
                  }`
            }
          >
            <Suspense fallback={<SceneSkeleton />}>
              <RubikScene />
            </Suspense>
          </div>

          {/* Mobile 3D Viewport Controls (Pin / Collapse) */}
          {!isCubeFullscreen && (
            <div className="flex lg:hidden items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 truncate">
              <Box className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{t.mobileViewport.previewLabel}</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {!isMobileCubeCollapsed && (
                <button
                  type="button"
                  onClick={() => setIsMobileCubePinned((v) => !v)}
                  data-testid="mobile-cube-pin-btn"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-semibold border transition cursor-pointer ${
                    isMobileCubePinned
                      ? 'bg-sky-50 border-sky-300 text-sky-700 dark:bg-sky-500/15 dark:border-sky-500/40 dark:text-sky-300'
                      : 'bg-slate-100 border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isMobileCubePinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                  <span>{isMobileCubePinned ? t.mobileViewport.pinCube : t.mobileViewport.unpinCube}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMobileCubeCollapsed((v) => !v)}
                data-testid="mobile-cube-collapse-btn"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                {isMobileCubeCollapsed ? (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>{t.mobileViewport.expandCube}</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>{t.mobileViewport.collapseCube}</span>
                  </>
                )}
              </button>
            </div>
          </div>
          )}
        </section>

        {/* Right Control Column */}
        <section className="lg:col-span-5 xl:col-span-5 space-y-4 lg:pb-8">
          {mode === 'paint' && <ColorPalette />}
          {mode === 'solve' && (
            <Suspense fallback={<PanelSkeleton />}>
              <PlaybackBar />
            </Suspense>
          )}
          {mode === 'learn' && (
            <Suspense fallback={<PanelSkeleton />}>
              <LearningPanel />
            </Suspense>
          )}
          {mode === 'guide' && (
            <Suspense fallback={<PanelSkeleton />}>
              <GuidePanel />
            </Suspense>
          )}
          {mode === 'timer' && (
            <Suspense fallback={<PanelSkeleton />}>
              <TimerPanel />
            </Suspense>
          )}
        </section>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        data-testid="mobile-bottom-nav"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.45)]"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1 px-1.5 pt-1.5">
          {navTabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mobile-tab-${tab.id}`}
                onClick={() => setMode(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                  active
                    ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span className={active ? 'scale-105 transition-transform' : ''}>{tab.icon}</span>
                <span className="truncate max-w-full leading-tight">{tab.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <Suspense fallback={null}>
        <Net2DModal />
      </Suspense>
    </div>
  );
};

export default App;
