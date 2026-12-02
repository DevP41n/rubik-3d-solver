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
const SPEEDS: readonly PlaybackSpeed[] = [0.5, 1, 2];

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
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.trackSelectTitle}
          </h2>
          <button
            type="button"
            onClick={toggleFocusMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 ${
              focusMode
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-500/20 dark:border-indigo-400/50 dark:text-indigo-200'
                : 'bg-slate-100 border-slate-300 text-slate-600 dark:bg-slate-950 dark:border-slate-700 dark:text-slate-400'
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
                className={`flex flex-col items-start px-2.5 sm:px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                  isSelected
                    ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/25 dark:bg-sky-500/15 dark:border-sky-400'
                    : 'bg-slate-50 border-slate-200 hover:border-slate-400 dark:bg-slate-950/70 dark:border-slate-800 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-1">
                  <span
                    className={`text-xs font-bold truncate ${
                      isSelected
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {language === 'en' ? tr.nameEn : tr.nameVi}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    {language === 'en' ? tr.badgeEn : tr.badgeVi}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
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
                className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  isActive
                    ? 'bg-sky-500 text-white dark:text-slate-950 border-sky-400 shadow'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800 dark:hover:border-slate-600'
                }`}
              >
                {t.stepPrefix}
                {l.stepNumber}
              </button>
            );
          })}
        </div>

        {/* Sub-mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setLearnSubMode('demo')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              learnSubMode === 'demo'
                ? 'bg-white text-sky-700 shadow-sm dark:bg-slate-800 dark:text-sky-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {t.demoTab}
          </button>
          <button
            type="button"
            onClick={() => setLearnSubMode('practice')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              learnSubMode === 'practice'
                ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-800 dark:text-emerald-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" />
            {t.practiceTab}
          </button>
        </div>
      </div>

      {/* Lesson Details Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm dark:shadow-lg space-y-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {language === 'en' ? trackMeta.nameEn : trackMeta.nameVi}
          </div>
          <h3 className="text-sm font-bold text-sky-700 dark:text-sky-300">{lessonTitle}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{lessonSubtitle}</p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
          <span className="font-bold text-emerald-700 dark:text-emerald-300">{t.goalLabel}</span>
          {lessonGoal}
        </div>

        {learnSubMode === 'demo' ? (
          <>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {lessonExplanation}
            </p>

            {/* Key Algorithms */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.keyAlgorithms}
              </div>
              {lesson.algorithms.map((alg) => (
                <div
                  key={alg.label}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                      {language === 'en' ? alg.labelEn : alg.label}
                    </div>
                    <div className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 mt-0.5 break-words">
                      {alg.moves}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {language === 'en' ? alg.noteEn : alg.note}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => runLessonDemo(parseMoveSequence(alg.moves))}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:border-sky-500/30 dark:text-sky-300 transition cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    {t.tryAlg}
                  </button>
                </div>
              ))}
            </div>

            {/* Tips */}
            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 list-disc list-inside">
              {lessonTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>

            {/* Demo Playback Controls */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => runLessonDemo()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white shadow transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {t.watchDemo(activeLessonStep)}
                </button>

                <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 p-1 border border-slate-200 dark:border-slate-800">
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setPlaybackSpeed(sp)}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        playbackSpeed === sp
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      x{sp.toFixed(1)}
                    </button>
                  ))}
                </div>
              </div>

              {solutionMoves.length > 0 && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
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
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-300 cursor-pointer"
                        title={tp.toStart}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={stepBackward}
                        disabled={playbackIndex === 0 || !!activeAnimation}
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-300 cursor-pointer"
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
                        className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-300 cursor-pointer"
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
                        className={`px-1.5 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                          idx === playbackIndex
                            ? 'bg-sky-500 text-white dark:text-slate-950 border-sky-400'
                            : idx < playbackIndex
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                            : 'bg-white text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800'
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
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-500/45 p-3 space-y-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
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
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-transparent dark:text-slate-200 cursor-pointer"
                  >
                    {t.newExercise}
                  </button>
                  {activeLessonStep < lessons.length && (
                    <button
                      type="button"
                      onClick={() => selectLessonStep(activeLessonStep + 1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-white dark:text-slate-950 cursor-pointer"
                    >
                      {t.nextLesson(activeLessonStep + 1)}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ) : prevStepBroken ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 dark:bg-amber-950/45 dark:border-amber-500/40 p-3 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    {t.brokenPriorTitle(activeLessonStep - 1)}
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-200/80 mt-0.5">
                    {t.brokenPriorDesc}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300">
                  {t.movesUsedLabel}{' '}
                  <strong className="text-sky-600 dark:text-sky-300">{practiceMovesUsed}</strong>
                </span>
                <span className="text-slate-500 dark:text-slate-400">{t.autoCheckLabel}</span>
              </div>
            )}

            {/* Hint Display */}
            {practiceHintMove && !stepPassed && (
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 dark:bg-indigo-950/40 dark:border-indigo-500/40 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-indigo-900 dark:text-indigo-200">
                  {t.hintPrefix} <strong className="font-black">{practiceHintMove}</strong> —{' '}
                  {getMoveDescription(practiceHintMove as Move, language)}
                </span>
              </div>
            )}

            {/* Practice Actions */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={requestPracticeHint}
                disabled={stepPassed}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 disabled:opacity-40 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:border-indigo-500/35 dark:text-indigo-200 transition cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {t.hintBtn}
              </button>
              <button
                type="button"
                onClick={() => resetPracticeExercise(false)}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.retryBtn}
              </button>
              <button
                type="button"
                onClick={() => resetPracticeExercise(true)}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.newPuzzleBtn}
              </button>
            </div>

            {/* 18-Move Practice Pad */}
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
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
                          className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            practiceHintMove === m
                              ? 'bg-indigo-500 text-white border-indigo-400 ring-2 ring-indigo-400/50'
                              : 'bg-slate-50 hover:bg-sky-100 hover:text-sky-700 border-slate-200 text-slate-800 dark:bg-slate-950 dark:hover:bg-sky-500/20 dark:hover:text-sky-300 dark:border-slate-800 dark:text-slate-200'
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
  );
};
