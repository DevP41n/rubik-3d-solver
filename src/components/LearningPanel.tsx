import React from 'react';
import {
  ALL_MOVES,
  FaceName,
  Move,
  getMoveDescription,
  parseMoveSequence,
} from '../core/cubeModel';
import {
  LEARNING_TRACKS,
  getTrackLessons,
  isLearningStepCompleted,
} from '../core/learningLessons';
import { UI_TEXT } from '../i18n/translations';
import { PlaybackSpeed, useCubeStore } from '../store/useCubeStore';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Eye,
  EyeOff,
  Lightbulb,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';

const FACE_ORDER_PAD: readonly FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
const SPEEDS: readonly PlaybackSpeed[] = [0.1, 0.5, 1, 2];

export const LearningPanel: React.FC = () => {
  const language = useCubeStore((s) => s.language);
  const cubeState = useCubeStore((s) => s.cubeState);
  const activeLearningTrack = useCubeStore((s) => s.activeLearningTrack);
  const activeLessonStep = useCubeStore((s) => s.activeLessonStep);
  const learnSubMode = useCubeStore((s) => s.learnSubMode);
  const focusMode = useCubeStore((s) => s.focusMode);
  const practiceMovesUsed = useCubeStore((s) => s.practiceMovesUsed);
  const practiceHintMove = useCubeStore((s) => s.practiceHintMove);
  const solutionMoves = useCubeStore((s) => s.solutionMoves);
  const playbackIndex = useCubeStore((s) => s.playbackIndex);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const playbackSpeed = useCubeStore((s) => s.playbackSpeed);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);

  const selectLearningTrack = useCubeStore((s) => s.selectLearningTrack);
  const selectLessonStep = useCubeStore((s) => s.selectLessonStep);
  const setLearnSubMode = useCubeStore((s) => s.setLearnSubMode);
  const toggleFocusMode = useCubeStore((s) => s.toggleFocusMode);
  const resetPracticeExercise = useCubeStore((s) => s.resetPracticeExercise);
  const runLessonDemo = useCubeStore((s) => s.runLessonDemo);
  const requestPracticeHint = useCubeStore((s) => s.requestPracticeHint);
  const enqueueManualMove = useCubeStore((s) => s.enqueueManualMove);
  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const jumpToStep = useCubeStore((s) => s.jumpToStep);
  const setPlaybackSpeed = useCubeStore((s) => s.setPlaybackSpeed);

  const t = UI_TEXT[language].learn;
  const tp = UI_TEXT[language].playback;

  const trackMeta = LEARNING_TRACKS.find((tr) => tr.id === activeLearningTrack) ?? LEARNING_TRACKS[0];
  const lessons = getTrackLessons(activeLearningTrack);
  const lesson = lessons[activeLessonStep - 1] ?? lessons[0];

  const lessonTitle = language === 'en' ? lesson.titleEn : lesson.titleVi;
  const lessonSubtitle = language === 'en' ? lesson.subtitleEn : lesson.subtitleVi;
  const lessonGoal = language === 'en' ? lesson.goalEn : lesson.goalVi;
  const lessonExplanation = language === 'en' ? lesson.explanationEn : lesson.explanationVi;
  const lessonTips = language === 'en' ? lesson.tipsEn : lesson.tipsVi;

  const stepPassed = isLearningStepCompleted(activeLessonStep, cubeState, activeLearningTrack);
  const prevStepBroken =
    activeLearningTrack !== 'drills' &&
    activeLessonStep > 1 &&
    !isLearningStepCompleted(activeLessonStep - 1, cubeState, activeLearningTrack);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Learning Track Selector (4 Methods) */}
      <div className="studio-card divide-y divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
        <div className="p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              {t.trackSelectTitle}
            </h2>
            <button
              type="button"
              onClick={toggleFocusMode}
              className={`btn-tactile inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 ${
                focusMode
                  ? 'bg-[#0066FF]/10 border-[#0066FF]/40 text-[#0066FF] dark:bg-blue-500/15 dark:border-blue-500/40 dark:text-blue-400'
                  : 'bg-zinc-100 border-zinc-200 text-zinc-600 dark:bg-[#0D0F12] dark:border-zinc-800 dark:text-zinc-400'
              }`}
              title={t.focusTitle}
            >
              {focusMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              Focus Mode
            </button>
          </div>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-1.5">
            {LEARNING_TRACKS.map((tr) => {
              const isSelected = tr.id === activeLearningTrack;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => selectLearningTrack(tr.id)}
                  className={`btn-tactile flex flex-col items-start px-2.5 sm:px-3 py-2 rounded-lg border text-left cursor-pointer ${
                    isSelected
                      ? 'bg-[#0066FF]/8 border-[#0066FF] dark:bg-blue-500/12 dark:border-blue-500'
                      : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:border-zinc-800 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`text-xs font-bold truncate ${
                        isSelected
                          ? 'text-[#0066FF] dark:text-blue-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {language === 'en' ? tr.nameEn : tr.nameVi}
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                      {language === 'en' ? tr.badgeEn : tr.badgeVi}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                    {language === 'en' ? tr.descEn : tr.descVi}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Step selector pills */}
          <div
            className={`grid gap-1.5 pt-1 ${
              lessons.length > 4 ? 'grid-cols-4 sm:grid-cols-7' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {lessons.map((l) => {
              const isActive = l.stepNumber === activeLessonStep;
              return (
                <button
                  key={l.stepNumber}
                  type="button"
                  onClick={() => selectLessonStep(l.stepNumber)}
                  className={`btn-tactile py-2 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                    isActive
                      ? 'bg-[#0066FF] text-white border-[#0066FF]'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:text-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                  }`}
                >
                  {t.stepPrefix}
                  {l.stepNumber}
                </button>
              );
            })}
          </div>

          {/* Sub-mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#0D0F12] border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setLearnSubMode('demo')}
              className={`btn-tactile inline-flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                learnSubMode === 'demo'
                  ? 'bg-white text-zinc-950 border border-zinc-200 dark:bg-zinc-800 dark:text-white dark:border-zinc-700'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200 border border-transparent'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {t.demoTab}
            </button>
            <button
              type="button"
              onClick={() => setLearnSubMode('practice')}
              className={`btn-tactile inline-flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                learnSubMode === 'practice'
                  ? 'bg-white text-emerald-700 border border-zinc-200 dark:bg-zinc-800 dark:text-emerald-400 dark:border-zinc-700'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              {t.practiceTab}
            </button>
          </div>
        </div>

        {/* Lesson Details Section */}
        <div className="p-3.5 sm:p-4 space-y-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {language === 'en' ? trackMeta.nameEn : trackMeta.nameVi}
            </div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 mt-0.5">{lessonTitle}</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{lessonSubtitle}</p>
          </div>

          <div className="studio-inset p-3 text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
            <span className="font-bold text-emerald-700 dark:text-emerald-400">{t.goalLabel}</span>
            {lessonGoal}
          </div>

          {learnSubMode === 'demo' ? (
            <>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {lessonExplanation}
              </p>

              {/* Key Algorithms */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.keyAlgorithms}
                </div>
                {lesson.algorithms.map((alg) => (
                  <div
                    key={alg.label}
                    className="studio-inset p-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {language === 'en' ? alg.labelEn : alg.label}
                      </div>
                      <div className="font-mono text-xs font-bold text-[#0066FF] dark:text-blue-400 mt-0.5 break-words">
                        {alg.moves}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {language === 'en' ? alg.noteEn : alg.note}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => runLessonDemo(parseMoveSequence(alg.moves))}
                      className="btn-tactile shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-900 dark:bg-[#181B21] dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current text-[#0066FF] dark:text-blue-400" />
                      {t.tryAlg}
                    </button>
                  </div>
                ))}
              </div>

              {/* Tips */}
              <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400 list-disc list-inside leading-relaxed">
                {lessonTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>

              {/* Demo Playback Controls */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => runLessonDemo()}
                    className="btn-tactile inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold bg-[#0066FF] hover:bg-[#1D74FF] text-white cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {t.watchDemo(activeLessonStep)}
                  </button>

                  <div className="inline-flex items-center rounded-lg bg-zinc-100 dark:bg-[#0D0F12] p-1 border border-zinc-200 dark:border-zinc-800">
                    {SPEEDS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setPlaybackSpeed(sp)}
                        className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold cursor-pointer ${
                          playbackSpeed === sp
                            ? 'bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white'
                            : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                        }`}
                      >
                        x{sp.toFixed(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {solutionMoves.length > 0 && (
                  <div className="studio-inset p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold text-[#0066FF] dark:text-blue-400">
                        {playbackIndex < solutionMoves.length
                          ? t.demoStepStatus(
                              playbackIndex + 1,
                              solutionMoves.length,
                              solutionMoves[playbackIndex],
                            )
                          : t.demoFinished}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => jumpToStep(0)}
                          className="btn-tactile p-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer"
                          title={tp.toStart}
                          aria-label={tp.toStart}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={stepBackward}
                          disabled={playbackIndex === 0 || !!activeAnimation}
                          aria-label={tp.prevStep}
                          className="btn-tactile p-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={togglePlay}
                          aria-label={isPlaying ? tp.pause : tp.play}
                          className="btn-tactile p-1.5 rounded-md bg-[#0066FF] hover:bg-[#1D74FF] text-white cursor-pointer"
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
                          aria-label={tp.nextStep}
                          className="btn-tactile p-1.5 rounded-md bg-white hover:bg-zinc-100 border border-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {solutionMoves.map((m, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => jumpToStep(idx)}
                          className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-bold border cursor-pointer ${
                            idx === playbackIndex
                              ? 'bg-[#0066FF] text-white border-[#0066FF]'
                              : idx < playbackIndex
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                              : 'bg-white text-zinc-600 border-zinc-200 dark:bg-[#111317] dark:text-zinc-400 dark:border-zinc-800'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Practice Sub-Mode */
            <div className="space-y-3">
              {stepPassed ? (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/35 dark:border-emerald-500/40 p-3 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                        {t.passedTitle(activeLessonStep)}
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
                        {t.passedDesc(practiceMovesUsed)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => resetPracticeExercise(true)}
                      className="btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-100 cursor-pointer"
                    >
                      {t.newExercise}
                    </button>
                    {activeLessonStep < lessons.length && (
                      <button
                        type="button"
                        onClick={() => selectLessonStep(activeLessonStep + 1)}
                        className="btn-tactile inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                      >
                        {t.nextLesson(activeLessonStep + 1)}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : prevStepBroken ? (
                <div className="rounded-lg bg-amber-50 border border-amber-200 dark:bg-amber-950/35 dark:border-amber-500/40 p-3 flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                      {t.brokenPriorTitle(activeLessonStep - 1)}
                    </p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-200/80 mt-0.5">
                      {t.brokenPriorDesc}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="studio-inset px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-700 dark:text-zinc-300">
                    {t.movesUsedLabel}{' '}
                    <strong className="font-mono text-[#0066FF] dark:text-blue-400 tabular-nums">
                      {practiceMovesUsed}
                    </strong>
                  </span>
                  <span className="text-zinc-500 dark:text-zinc-400">{t.autoCheckLabel}</span>
                </div>
              )}

              {/* Hint Display */}
              {practiceHintMove && !stepPassed && (
                <div className="rounded-lg bg-[#0066FF]/8 border border-[#0066FF]/30 dark:bg-blue-500/12 dark:border-blue-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {t.hintPrefix}{' '}
                    <strong className="font-mono font-black text-[#0066FF] dark:text-blue-400">
                      {practiceHintMove}
                    </strong>{' '}
                    — {getMoveDescription(practiceHintMove as Move, language)}
                  </span>
                </div>
              )}

              {/* Practice Actions */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={requestPracticeHint}
                  disabled={stepPassed}
                  className="btn-tactile inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#0066FF]/10 hover:bg-[#0066FF]/15 border border-[#0066FF]/30 text-[#0066FF] disabled:opacity-40 dark:bg-blue-500/15 dark:hover:bg-blue-500/20 dark:border-blue-500/35 dark:text-blue-300 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  {t.hintBtn}
                </button>
                <button
                  type="button"
                  onClick={() => resetPracticeExercise(false)}
                  className="btn-tactile inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.retryBtn}
                </button>
                <button
                  type="button"
                  onClick={() => resetPracticeExercise(true)}
                  className="btn-tactile inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t.newPuzzleBtn}
                </button>
              </div>

              {/* 18-Move Practice Pad */}
              <div>
                <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.practicePadLabel}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-1.5">
                  {FACE_ORDER_PAD.map((face) => {
                    const movesForFace = ALL_MOVES.filter((m) => m[0] === face);
                    return (
                      <div key={face} className="flex flex-col gap-1">
                        {movesForFace.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => enqueueManualMove(m)}
                            className={`btn-tactile py-2 rounded-md font-mono text-xs font-bold border cursor-pointer ${
                              practiceHintMove === m
                                ? 'bg-[#0066FF] text-white border-[#0066FF] ring-2 ring-[#0066FF]/35'
                                : 'bg-zinc-50 hover:bg-[#0066FF]/10 hover:text-[#0066FF] border-zinc-200 text-zinc-800 dark:bg-[#0D0F12] dark:hover:bg-blue-500/15 dark:hover:text-blue-400 dark:border-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
