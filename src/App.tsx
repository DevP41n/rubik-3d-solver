import React, { Suspense, useEffect } from 'react';
import { FaceName, Move, SOLID_COLORS } from './core/cubeModel';
import { UI_TEXT } from './i18n/translations';
import { AppMode, useCubeStore } from './store/useCubeStore';
import { ColorPalette } from './components/ColorPalette';
import {
  BookOpenText,
  Box,
  Cpu,
  GraduationCap,
  Languages,
  Moon,
  Palette,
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
  <div className="w-full h-full min-h-[360px] rounded-2xl bg-slate-200/70 dark:bg-slate-900/80 border border-slate-300/70 dark:border-slate-800 flex items-center justify-center animate-pulse">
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

  const t = UI_TEXT[language];

  useEffect(() => {
    initSolverWorker();
  }, [initSolverWorker]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Keyboard shortcuts across Paint, Solve, and Learn modes
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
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
    paintWizardActive,
    paintWizardStep,
    setSelectedColor,
    paintWizardAssignColor,
    paintWizardSetStep,
    stopPaintWizard,
    enqueueManualMove,
    togglePlay,
    stepForward,
    stepBackward,
  ]);

  const navTabs: { id: AppMode; label: string; icon: React.ReactNode }[] = [
    { id: 'paint', label: t.tabs.paint, icon: <Palette className="w-4 h-4" /> },
    { id: 'solve', label: t.tabs.solve, icon: <PlayCircle className="w-4 h-4" /> },
    { id: 'learn', label: t.tabs.learn, icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'guide', label: t.tabs.guide, icon: <BookOpenText className="w-4 h-4" /> },
    { id: 'timer', label: t.tabs.timer, icon: <Timer className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Box className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                {t.appTitle}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          <nav className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto order-3 lg:order-2 w-full lg:w-auto justify-center">
            {navTabs.map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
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

          {/* Right Controls: Worker pill + Language toggle + Theme toggle */}
          <div className="flex items-center gap-1.5 order-2 lg:order-3">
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* 3D Interactive Cube Viewport */}
        <section className="lg:col-span-7 xl:col-span-7 h-[400px] sm:h-[500px] lg:h-[calc(100vh-110px)] lg:sticky lg:top-[76px]">
          <Suspense fallback={<SceneSkeleton />}>
            <RubikScene />
          </Suspense>
        </section>

        {/* Right Control Column */}
        <section className="lg:col-span-5 xl:col-span-5 space-y-4 pb-8">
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

      <Suspense fallback={null}>
        <Net2DModal />
      </Suspense>
    </div>
  );
};

export default App;
