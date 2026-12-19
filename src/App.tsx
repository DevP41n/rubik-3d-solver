import React, { Suspense, useEffect, useState } from 'react';
import { FaceName, Move, SOLID_COLORS } from './core/cubeModel';
import { UI_TEXT } from './i18n/translations';
import { AppMode, useCubeStore } from './store/useCubeStore';
import { ColorPalette } from './components/ColorPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  BookOpenText,
  Box,
  ChevronDown,
  ChevronUp,
  Cpu,
  GraduationCap,
  Grid3X3,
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
const OllPllPanel = React.lazy(() =>
  import('./components/OllPllPanel').then((m) => ({ default: m.OllPllPanel })),
);
const GuidePanel = React.lazy(() =>
  import('./components/GuidePanel').then((m) => ({ default: m.GuidePanel })),
);
const TimerPanel = React.lazy(() =>
  import('./components/TimerPanel').then((m) => ({ default: m.TimerPanel })),
);

const BrandMark: React.FC = () => (
  <svg
    viewBox="0 0 32 32"
    className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-950 p-1"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="12.5" height="12.5" rx="2.5" fill="#0066FF" />
    <rect x="17.5" y="2" width="12.5" height="12.5" rx="2.5" fill="#F4F4F5" />
    <rect x="2" y="17.5" width="12.5" height="12.5" rx="2.5" fill="#22C55E" />
    <rect x="17.5" y="17.5" width="12.5" height="12.5" rx="2.5" fill="#EF4444" />
  </svg>
);

const SceneSkeleton: React.FC = () => (
  <div className="w-full h-full min-h-[210px] sm:min-h-[340px] rounded-xl bg-zinc-200/70 dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex items-center justify-center animate-pulse">
    <Box className="w-7 h-7 text-zinc-400 dark:text-zinc-600" />
  </div>
);

const PanelSkeleton: React.FC = () => (
  <div className="studio-card p-5 space-y-3 animate-pulse">
    <div className="h-5 w-44 rounded bg-zinc-200 dark:bg-zinc-800" />
    <div className="h-24 w-full rounded-lg bg-zinc-100 dark:bg-zinc-900" />
    <div className="h-10 w-full rounded-lg bg-zinc-100 dark:bg-zinc-900" />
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
  const setNetModalOpen = useCubeStore((s) => s.setNetModalOpen);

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

      if (e.key === ' ' && (mode === 'solve' || mode === 'learn' || mode === 'ollpll' || mode === 'guide')) {
        e.preventDefault();
        togglePlay();
        return;
      }
      if (e.key === 'ArrowRight' && (mode === 'solve' || mode === 'learn' || mode === 'ollpll' || mode === 'guide')) {
        stepForward();
        return;
      }
      if (e.key === 'ArrowLeft' && (mode === 'solve' || mode === 'learn' || mode === 'ollpll' || mode === 'guide')) {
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
    { id: 'ollpll', label: t.tabs.ollpll, mobileLabel: t.mobileTabs.ollpll, icon: <Grid3X3 className="w-4 h-4" /> },
    { id: 'guide', label: t.tabs.guide, mobileLabel: t.mobileTabs.guide, icon: <BookOpenText className="w-4 h-4" /> },
    { id: 'timer', label: t.tabs.timer, mobileLabel: t.mobileTabs.timer, icon: <Timer className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen min-h-dvh flex flex-col studio-backdrop text-[#111113] dark:text-[#F5F5F7] transition-colors duration-150">
      {/* Top Navbar — crisp studio header without heavy blur readback over WebGL */}
      <header className="sticky top-0 z-30 border-b border-black/10 dark:border-white/10 bg-white/96 dark:bg-[#0D0F14]/96">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 h-12 sm:h-14 flex items-center justify-between gap-2 xl:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <BrandMark />
            <div>
              <h1 className="text-sm sm:text-[15px] font-bold tracking-tight text-[#111113] dark:text-[#F5F5F7] leading-tight whitespace-nowrap">
                <span>Rubik 3D Solver</span>
                <span className="hidden min-[410px]:inline"> &amp; Trainer</span>
              </h1>
              <p className="text-[11px] text-[#575860] dark:text-[#9898A2] hidden sm:block lg:hidden 2xl:block truncate">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          {/* Desktop Inline Mode Tabs */}
          <nav className="hidden lg:flex items-center gap-0.5 2xl:gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 shrink-0">
            {navTabs.map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`btn-tactile inline-flex items-center gap-1 xl:gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg text-[11px] xl:text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#111113] text-white shadow-sm dark:bg-[#F5F5F7] dark:text-[#111113]'
                      : 'text-[#575860] hover:text-[#111113] hover:bg-black/5 dark:text-[#9898A2] dark:hover:text-white dark:hover:bg-white/5'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Worker status + Sound + Language + Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex 2xl:hidden items-center justify-center w-8 h-8 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/10"
              title={solverReady ? t.workerReady : t.workerLoading}
              aria-label={solverReady ? t.workerReady : t.workerLoading}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  solverReady ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
            </div>
            <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-[11px] font-medium">
              <Cpu
                className={`w-3.5 h-3.5 ${
                  solverReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500 animate-pulse'
                }`}
              />
              <span className={solverReady ? 'text-[#111113] dark:text-zinc-200' : 'text-zinc-500 dark:text-zinc-400'}>
                {solverReady ? t.workerReady : t.workerLoading}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? t.soundMuteTooltip : t.soundUnmuteTooltip}
              aria-label={soundEnabled ? t.soundMuteTooltip : t.soundUnmuteTooltip}
              data-testid="sound-toggle-btn"
              className="btn-tactile inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/[0.04] hover:bg-black/[0.08] border border-black/10 text-[#111113] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/10 dark:text-zinc-200 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              title={t.langTooltip}
              aria-label={t.langTooltip}
              className="btn-tactile inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-mono font-bold bg-black/[0.04] hover:bg-black/[0.08] border border-black/10 text-[#111113] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/10 dark:text-zinc-200 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>{language.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.themeToLight : t.themeToDark}
              aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
              className="btn-tactile inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/[0.04] hover:bg-black/[0.08] border border-black/10 text-[#111113] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/10 dark:text-zinc-200 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" />
              )}
            </button>
          </div>
        </div>

        {/* Author Credit Sub-bar inside Header */}
        <div
          data-testid="app-credit-header"
          className="border-t border-black/[0.07] dark:border-white/[0.07] bg-black/[0.02] dark:bg-white/[0.02]"
        >
          <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 h-7 flex items-center justify-between sm:justify-end gap-2 text-[11px]">
            <span className="font-mono font-semibold uppercase tracking-wider text-[10px] text-[#575860] dark:text-[#9898A2]">
              Cre by
            </span>
            <div className="flex items-center gap-1.5">
              <a
                href="https://www.facebook.com/devPa1n/"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="credit-facebook-link"
                className="btn-tactile inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-black/10 dark:border-white/12 bg-white/80 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-[#111113] dark:text-[#F5F5F7] font-medium leading-tight transition-colors"
              >
                <svg className="w-3 h-3 text-[#1877F2] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z" />
                </svg>
                <span>devPa1n</span>
              </a>
              <a
                href="https://www.tiktok.com/@s1mpl3th1ng"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="credit-tiktok-link"
                className="btn-tactile inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-black/10 dark:border-white/12 bg-white/80 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-[#111113] dark:text-[#F5F5F7] font-medium leading-tight transition-colors"
              >
                <svg className="w-3 h-3 text-[#111113] dark:text-[#F5F5F7] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.76a8.26 8.26 0 0 0 4.76 1.52V6.83a4.84 4.84 0 0 1-1-.14z" />
                </svg>
                <span>@s1mpl3th1ng</span>
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Split Layout */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* 3D Interactive Cube Viewport */}
        <section
          className={
            isCubeFullscreen
              ? 'fixed inset-0 z-50 h-dvh w-screen studio-backdrop p-2 sm:p-4 pb-safe flex flex-col'
              : `lg:col-span-7 xl:col-span-7 flex flex-col gap-1.5 ${
                  isMobileCubePinned && !isMobileCubeCollapsed
                    ? 'sticky top-[78px] sm:top-[86px] z-20 -mx-3 px-3 pt-1 pb-1.5 bg-[#EBEEF5] dark:bg-[#090B10] sm:mx-0 sm:px-0 lg:bg-transparent lg:p-0'
                    : ''
                } lg:h-[calc(100dvh-124px)] lg:sticky lg:top-[104px]`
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
            <ErrorBoundary
              fallback={(_, reset) => (
                <div className="studio-stage w-full h-full min-h-[210px] sm:min-h-[340px] rounded-xl border border-black/10 dark:border-white/10 flex flex-col items-center justify-center p-5 text-center gap-3">
                  <p className="text-sm font-bold text-[#111113] dark:text-[#F5F5F7]">
                    {language === 'en'
                      ? 'Could not initialize 3D Rubik viewport'
                      : 'Không thể khởi tạo khung hình Rubik 3D'}
                  </p>
                  <p className="text-xs text-[#575860] dark:text-[#9898A2] max-w-sm">
                    {language === 'en'
                      ? 'Your browser may have WebGL disabled or encountered a GPU error. You can still paint and solve using the 2D Net.'
                      : 'Trình duyệt có thể đang tắt WebGL hoặc gặp lỗi GPU. Bạn vẫn có thể tô màu và giải Rubik bằng Sơ đồ 2D.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={reset}
                      className="btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] text-white cursor-pointer"
                    >
                      {language === 'en' ? 'Retry 3D' : 'Thử lại 3D'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNetModalOpen(true)}
                      className="btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/90 hover:bg-white border border-black/10 text-[#111113] dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/12 dark:text-white cursor-pointer"
                    >
                      {t.palette.openNet2D}
                    </button>
                  </div>
                </div>
              )}
            >
              <Suspense fallback={<SceneSkeleton />}>
                <RubikScene />
              </Suspense>
            </ErrorBoundary>
          </div>

          {/* Mobile 3D Viewport Controls (Pin / Collapse) */}
          {!isCubeFullscreen && (
            <div className="flex lg:hidden items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-600 dark:text-zinc-300 truncate">
                <Box className="w-3.5 h-3.5 text-[#0066FF] dark:text-blue-400 shrink-0" />
                <span className="truncate">{t.mobileViewport.previewLabel}</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {!isMobileCubeCollapsed && (
                  <button
                    type="button"
                    onClick={() => setIsMobileCubePinned((v) => !v)}
                    data-testid="mobile-cube-pin-btn"
                    className={`btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold border cursor-pointer ${
                      isMobileCubePinned
                        ? 'bg-[#0066FF]/10 border-[#0066FF]/40 text-[#0066FF] dark:bg-blue-500/15 dark:border-blue-500/40 dark:text-blue-400'
                        : 'bg-zinc-100 border-zinc-200 text-zinc-600 dark:bg-zinc-800/80 dark:border-zinc-700 dark:text-zinc-300'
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
                  className="btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer"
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

        {/* Right Workbench Column */}
        <section key={mode} className="studio-enter lg:col-span-5 xl:col-span-5 space-y-4 lg:pb-8">
          <ErrorBoundary
            fallback={(_, reset) => (
              <div className="studio-card p-5 text-center space-y-3">
                <p className="text-sm font-semibold">
                  {language === 'en' ? 'Panel failed to load' : 'Không thể tải bảng điều khiển'}
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className="btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#007AFF] text-white cursor-pointer"
                >
                  {language === 'en' ? 'Retry' : 'Thử lại'}
                </button>
              </div>
            )}
          >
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
            {mode === 'ollpll' && (
              <Suspense fallback={<PanelSkeleton />}>
                <OllPllPanel />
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
          </ErrorBoundary>
        </section>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        data-testid="mobile-bottom-nav"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-black/10 dark:border-white/10 bg-white/96 dark:bg-[#0D0F14]/96 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-6 gap-0.5 px-1 pt-1.5">
          {navTabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mobile-tab-${tab.id}`}
                onClick={() => setMode(tab.id)}
                className={`btn-tactile flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                  active
                    ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#60A5FA]'
                    : 'text-[#575860] hover:text-[#111113] dark:text-[#9898A2] dark:hover:text-white'
                }`}
              >
                <span>{tab.icon}</span>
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
