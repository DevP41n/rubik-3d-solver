import { create } from 'zustand';
import {
  CubeState,
  FACE_ORDER,
  FaceName,
  Move,
  SolidColor,
  StickerColor,
  applyMove,
  applyMoves,
  createBlankCube,
  createSolvedCube,
  generateScramble,
  invertMove,
  isCenterIndex,
  isSolvedCube,
  parseMoveSequence,
  toKociembaString,
} from '../core/cubeModel';
import {
  LearningTrackId,
  createLearningSolvedCube,
  generatePracticeStateForStep,
  getTrackLessons,
  isLearningStepCompleted,
} from '../core/learningLessons';
import { solveLBL } from '../core/solverLBL';
import { SolverStage, solveCFOP } from '../core/solverCFOP';
import { solveRoux } from '../core/solverRoux';
import { solveZZ } from '../core/solverZZ';
import { ValidationResult, validateCube } from '../core/validator';
import type { Language, ThemeMode } from '../i18n/translations';
import type { TimerPenalty, TimerSolveRecord } from '../core/timerStats';
import {
  playPaintTapSound,
  playSuccessChime,
  playTurnSound,
} from '../utils/soundEffects';
import { kociembaClient } from '../workers/solverClient';

export const WIZARD_FACES: readonly FaceName[] = ['U', 'F', 'R', 'B', 'L', 'D'] as const;
export const WIZARD_LOCAL_SLOTS: readonly number[] = [0, 1, 2, 3, 5, 6, 7, 8] as const;

export interface WizardSlot {
  step: number;
  face: FaceName;
  localSlot: number;
  faceletIndex: number;
}

export const WIZARD_SEQUENCE: readonly WizardSlot[] = WIZARD_FACES.flatMap((face, faceOrderIdx) => {
  const faceOffset = FACE_ORDER.indexOf(face) * 9;
  return WIZARD_LOCAL_SLOTS.map((localSlot, localOrderIdx) => ({
    step: faceOrderIdx * WIZARD_LOCAL_SLOTS.length + localOrderIdx,
    face,
    localSlot,
    faceletIndex: faceOffset + localSlot,
  }));
});

export type AppMode = 'paint' | 'solve' | 'learn' | 'ollpll' | 'guide' | 'timer';
export type SolverAlgorithm = 'kociemba' | 'lbl' | 'cfop' | 'zz' | 'roux';
export type PlaybackSpeed = 0.1 | 0.5 | 1 | 2;
export type LearnSubMode = 'demo' | 'practice';

export interface ActiveAnimation {
  id: number;
  move: Move;
  kind: 'manual' | 'playback-forward' | 'playback-backward';
}

export interface CameraViewRequest {
  target: FaceName | 'ISO' | 'LEARN_ISO';
  nonce: number;
}

interface QueuedManualMove {
  move: Move;
  recordInPractice?: boolean;
}

interface CubeStoreState {
  // Preferences
  language: Language;
  theme: ThemeMode;
  soundEnabled: boolean;
  swipeToTurnEnabled: boolean;
  isSwipingCube: boolean;
  isCubeFullscreen: boolean;

  // Core cube state
  cubeState: CubeState;
  mode: AppMode;

  // Paint state
  selectedColor: StickerColor;
  lockCenters: boolean;
  selectedStickerIndex: number | null;
  paintHistory: CubeState[];
  isNetModalOpen: boolean;
  paintWizardActive: boolean;
  paintWizardStep: number;

  // Validation
  validation: ValidationResult;

  // Solver & Playback
  solverAlgorithm: SolverAlgorithm;
  isSolving: boolean;
  solverReady: boolean;
  solveError: string | null;
  solveDurationMs: number | null;
  solutionStartState: CubeState | null;
  solutionMoves: Move[];
  solutionStages: SolverStage[] | null;
  playbackIndex: number;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;

  // Animation pipeline
  activeAnimation: ActiveAnimation | null;
  manualQueue: QueuedManualMove[];
  nextAnimId: number;

  // Learning mode
  activeLearningTrack: LearningTrackId;
  activeLessonStep: number;
  learnSubMode: LearnSubMode;
  focusMode: boolean;
  practiceMovesUsed: number;
  practiceHintMove: Move | null;
  practiceInitialState: CubeState;

  // Camera view control
  cameraRequest: CameraViewRequest | null;

  // Guide mode preview
  guidePreviewMove: Move | null;

  // WCA Timer state
  timerSolves: TimerSolveRecord[];
  timerInspectionEnabled: boolean;
  timerScrambleMoves: Move[];

  // Actions
  initSolverWorker: () => void;
  setMode: (mode: AppMode) => void;
  setSelectedColor: (color: StickerColor) => void;
  setSelectedStickerIndex: (index: number | null) => void;
  toggleLockCenters: () => void;
  setNetModalOpen: (open: boolean) => void;

  paintSticker: (index: number, colorOverride?: StickerColor) => void;
  applyScannedFace: (face: FaceName, colors: readonly StickerColor[]) => void;
  undoPaint: () => void;
  resetSolved: () => void;
  clearStickers: () => void;
  scrambleCube: () => void;

  setSolverAlgorithm: (alg: SolverAlgorithm) => void;
  solveCurrentCube: () => Promise<void>;
  clearSolution: () => void;

  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  togglePlay: () => void;
  stopPlay: () => void;
  stepForward: () => void;
  stepBackward: () => void;
  jumpToStep: (stepIndex: number) => void;

  enqueueManualMove: (move: Move) => void;
  completeActiveAnimation: () => void;

  // Learning actions
  selectLearningTrack: (trackId: LearningTrackId) => void;
  selectLessonStep: (step: number) => void;
  setLearnSubMode: (subMode: LearnSubMode) => void;
  toggleFocusMode: () => void;
  resetPracticeExercise: (randomize?: boolean) => void;
  runLessonDemo: (moves?: Move[]) => void;
  requestPracticeHint: () => void;

  requestCameraView: (target: FaceName | 'ISO' | 'LEARN_ISO') => void;

  previewGuideMove: (move: Move, resetFirst?: boolean) => void;
  runGuideSequence: (moves: Move[], resetFirst?: boolean) => void;
  resetGuideCube: () => void;
  openOllPllCase: (
    setupMoves: Move[],
    algMoves: Move[],
    autoPlay?: boolean,
    playSetupFromSolved?: boolean,
  ) => void;

  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  toggleSwipeToTurn: () => void;
  setIsSwipingCube: (active: boolean) => void;
  setCubeFullscreen: (fullscreen: boolean) => void;
  toggleCubeFullscreen: () => void;

  startPaintWizard: () => void;
  stopPaintWizard: () => void;
  paintWizardSetStep: (step: number, snapCamera?: boolean) => void;
  paintWizardSelectFace: (face: FaceName) => void;
  paintWizardAssignColor: (color: StickerColor) => void;

  // Timer & 5-method benchmark actions
  nextTimerScramble: () => void;
  addTimerSolve: (timeMs: number, penalty?: TimerPenalty) => void;
  updateTimerSolvePenalty: (id: string, penalty: TimerPenalty) => void;
  deleteTimerSolve: (id: string) => void;
  clearTimerSolves: () => void;
  toggleTimerInspection: () => void;
  loadTimerScrambleToCube: (scrambleStr: string) => void;
  solveTimerScramble: (algorithmOverride?: SolverAlgorithm, scrambleStrOverride?: string) => Promise<void>;
  applyBenchmarkSolution: (
    algorithm: SolverAlgorithm,
    snapshot: CubeState,
    moves: Move[],
    stages: SolverStage[] | null,
    durationMs: number,
  ) => void;
}

function safeGetStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore restricted storage / quota errors
  }
}

function getInitialLanguage(): Language {
  const saved = safeGetStorage('rubik-lang');
  return saved === 'en' ? 'en' : 'vi';
}

function getInitialTheme(): ThemeMode {
  const saved = safeGetStorage('rubik-theme');
  const mode: ThemeMode = saved === 'light' ? 'light' : 'dark';
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
  return mode;
}

function applyThemeClass(mode: ThemeMode): void {
  safeSetStorage('rubik-theme', mode);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
}

function getInitialSoundEnabled(): boolean {
  const saved = safeGetStorage('rubik-sound');
  return saved === 'off' ? false : true;
}

const TIMER_SOLVES_STORAGE_KEY = 'rubik-timer-solves';
const TIMER_INSPECTION_STORAGE_KEY = 'rubik-timer-inspection';

function getInitialTimerSolves(): TimerSolveRecord[] {
  try {
    const raw = safeGetStorage(TIMER_SOLVES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is TimerSolveRecord =>
        x &&
        typeof x.id === 'string' &&
        typeof x.timeMs === 'number' &&
        (x.penalty === 'OK' || x.penalty === '+2' || x.penalty === 'DNF') &&
        typeof x.scramble === 'string' &&
        typeof x.timestamp === 'number',
    );
  } catch {
    return [];
  }
}

function persistTimerSolves(solves: TimerSolveRecord[]): void {
  safeSetStorage(TIMER_SOLVES_STORAGE_KEY, JSON.stringify(solves.slice(0, 200)));
}

function getInitialTimerInspection(): boolean {
  return safeGetStorage(TIMER_INSPECTION_STORAGE_KEY) === 'on';
}

const initialCube = createSolvedCube();
const initialLang = getInitialLanguage();
const initialTheme = getInitialTheme();
const initialSound = getInitialSoundEnabled();
const initialTimerSolves = getInitialTimerSolves();
const initialTimerInspection = getInitialTimerInspection();
const initialTimerScramble = generateScramble(20);

export const useCubeStore = create<CubeStoreState>((set, get) => {
  const recomputeValidation = (state: CubeState, langOverride?: Language): ValidationResult =>
    validateCube(state, langOverride ?? get().language);

  const emitTurnSound = (move: Move) => {
    playTurnSound(get().soundEnabled, move.endsWith('2'));
  };

  return {
    language: initialLang,
    theme: initialTheme,
    soundEnabled: initialSound,
    swipeToTurnEnabled: true,
    isSwipingCube: false,
    isCubeFullscreen: false,

    cubeState: initialCube,
    mode: 'paint',

    selectedColor: 'W',
    lockCenters: true,
    selectedStickerIndex: null,
    paintHistory: [],
    isNetModalOpen: false,
    paintWizardActive: false,
    paintWizardStep: 0,

    validation: validateCube(initialCube, initialLang),

    solverAlgorithm: 'kociemba',
    isSolving: false,
    solverReady: false,
    solveError: null,
    solveDurationMs: null,
    solutionStartState: null,
    solutionMoves: [],
    solutionStages: null,
    playbackIndex: 0,
    isPlaying: false,
    playbackSpeed: 1,

    activeAnimation: null,
    manualQueue: [],
    nextAnimId: 1,

    activeLearningTrack: 'lbl',
    activeLessonStep: 1,
    learnSubMode: 'demo',
    focusMode: true,
    practiceMovesUsed: 0,
    practiceHintMove: null,
    practiceInitialState: createLearningSolvedCube(),

    cameraRequest: null,
    guidePreviewMove: null,

    timerSolves: initialTimerSolves,
    timerInspectionEnabled: initialTimerInspection,
    timerScrambleMoves: initialTimerScramble,

    initSolverWorker: () => {
      kociembaClient.subscribeReady((ready) => {
        set({ solverReady: ready });
      });
      kociembaClient.warmup();
    },

    setLanguage: (language) => {
      safeSetStorage('rubik-lang', language);
      const s = get();
      set({
        language,
        validation: validateCube(s.cubeState, language),
        solveError: null,
      });
    },

    toggleLanguage: () => {
      const next: Language = get().language === 'vi' ? 'en' : 'vi';
      get().setLanguage(next);
    },

    setTheme: (theme) => {
      applyThemeClass(theme);
      set({ theme });
    },

    toggleTheme: () => {
      const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
      get().setTheme(next);
    },

    toggleSound: () => {
      const next = !get().soundEnabled;
      safeSetStorage('rubik-sound', next ? 'on' : 'off');
      set({ soundEnabled: next });
      if (next) {
        playPaintTapSound(true);
      }
    },

    toggleSwipeToTurn: () => set((s) => ({ swipeToTurnEnabled: !s.swipeToTurnEnabled, isSwipingCube: false })),

    setIsSwipingCube: (active) => set({ isSwipingCube: active }),

    setCubeFullscreen: (fullscreen) => set({ isCubeFullscreen: fullscreen }),

    toggleCubeFullscreen: () => set((s) => ({ isCubeFullscreen: !s.isCubeFullscreen })),

    setMode: (mode) => {
      const current = get();
      if (current.mode === mode) return;

      if (mode === 'learn') {
        const track = current.activeLearningTrack;
        const lessons = getTrackLessons(track);
        const step = Math.min(current.activeLessonStep, lessons.length);
        const lesson = lessons[step - 1];
        const base = createLearningSolvedCube();
        const setup =
          current.learnSubMode === 'practice'
            ? generatePracticeStateForStep(step, track)
            : applyMoves(base, lesson.demoSetupMoves);
        set({
          mode: 'learn',
          paintWizardActive: false,
          isSwipingCube: false,
          activeLessonStep: step,
          isPlaying: false,
          activeAnimation: null,
          manualQueue: [],
          cubeState: setup,
          practiceInitialState: setup,
          practiceMovesUsed: 0,
          practiceHintMove: null,
          solutionStartState: null,
          solutionMoves: [],
          solutionStages: null,
          playbackIndex: 0,
          validation: recomputeValidation(setup),
          cameraRequest: { target: 'LEARN_ISO', nonce: Date.now() },
        });
        return;
      }

      if (mode === 'ollpll') {
        const base = createLearningSolvedCube();
        set({
          mode: 'ollpll',
          paintWizardActive: false,
          isSwipingCube: false,
          isPlaying: false,
          activeAnimation: null,
          manualQueue: [],
          guidePreviewMove: null,
          cubeState: base,
          solutionStartState: null,
          solutionMoves: [],
          solutionStages: null,
          playbackIndex: 0,
          validation: recomputeValidation(base),
          cameraRequest: { target: 'LEARN_ISO', nonce: Date.now() },
        });
        return;
      }

      if (mode === 'guide') {
        const solved = createSolvedCube();
        set({
          mode: 'guide',
          paintWizardActive: false,
          isSwipingCube: false,
          isPlaying: false,
          activeAnimation: null,
          manualQueue: [],
          cubeState: solved,
          solutionStartState: null,
          solutionMoves: [],
          solutionStages: null,
          playbackIndex: 0,
          guidePreviewMove: null,
          validation: recomputeValidation(solved),
          cameraRequest: { target: 'ISO', nonce: Date.now() },
        });
        return;
      }

      if (mode === 'paint') {
        // When returning from learn or ollpll mode, restore solved cube if coming from z2 learning orientation
        const isLearningOrientation = current.mode === 'learn' || current.mode === 'ollpll';
        const nextCube = isLearningOrientation ? createSolvedCube() : current.cubeState;
        set({
          mode: 'paint',
          paintWizardActive: false,
          isSwipingCube: false,
          isPlaying: false,
          activeAnimation: null,
          manualQueue: [],
          guidePreviewMove: null,
          cubeState: nextCube,
          validation: recomputeValidation(nextCube),
          solveError: null,
          ...(isLearningOrientation || current.mode === 'guide'
            ? {
                solutionStartState: null,
                solutionMoves: [],
                solutionStages: null,
                playbackIndex: 0,
                cameraRequest: { target: 'ISO', nonce: Date.now() },
              }
            : {}),
        });
        return;
      }

      if (mode === 'timer') {
        const scramble =
          current.timerScrambleMoves.length > 0 ? current.timerScrambleMoves : generateScramble(20);
        const scrambledCube = applyMoves(createSolvedCube(), scramble);
        set({
          mode: 'timer',
          paintWizardActive: false,
          isSwipingCube: false,
          isPlaying: false,
          activeAnimation: null,
          manualQueue: [],
          guidePreviewMove: null,
          timerScrambleMoves: scramble,
          cubeState: scrambledCube,
          solutionStartState: null,
          solutionMoves: [],
          solutionStages: null,
          playbackIndex: 0,
          validation: recomputeValidation(scrambledCube),
          cameraRequest: { target: 'ISO', nonce: Date.now() },
        });
        return;
      }

      // Switching to 'solve'
      const fromLearn = current.mode === 'learn' || current.mode === 'ollpll';
      const nextCube = fromLearn ? createSolvedCube() : current.cubeState;
      set({
        mode: 'solve',
        paintWizardActive: false,
        isSwipingCube: false,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        guidePreviewMove: null,
        cubeState: nextCube,
        validation: recomputeValidation(nextCube),
        solveError: null,
        ...(fromLearn ? { cameraRequest: { target: 'ISO', nonce: Date.now() } } : {}),
      });
    },

    setSelectedColor: (color) => set({ selectedColor: color }),
    setSelectedStickerIndex: (index) => set({ selectedStickerIndex: index }),
    toggleLockCenters: () => set((s) => ({ lockCenters: !s.lockCenters })),
    setNetModalOpen: (open) => set({ isNetModalOpen: open }),

    paintSticker: (index, colorOverride) => {
      const s = get();
      if (s.mode !== 'paint' || s.activeAnimation) return;
      if (s.lockCenters && isCenterIndex(index)) {
        set({ selectedStickerIndex: index });
        return;
      }
      const targetColor = colorOverride ?? s.selectedColor;
      const wizardMatchIdx = s.paintWizardActive
        ? WIZARD_SEQUENCE.findIndex((item) => item.faceletIndex === index)
        : -1;
      if (s.cubeState[index] === targetColor) {
        set({
          selectedStickerIndex: index,
          ...(wizardMatchIdx >= 0 ? { paintWizardStep: wizardMatchIdx } : {}),
        });
        return;
      }
      const prev = s.cubeState.slice();
      const next = s.cubeState.slice();
      next[index] = targetColor;
      const nextValidation = recomputeValidation(next);
      playPaintTapSound(s.soundEnabled);
      if (!s.validation.valid && nextValidation.valid) {
        playSuccessChime(s.soundEnabled);
      }
      set({
        cubeState: next,
        selectedStickerIndex: index,
        ...(wizardMatchIdx >= 0 ? { paintWizardStep: wizardMatchIdx } : {}),
        paintHistory: [...s.paintHistory.slice(-59), prev],
        validation: nextValidation,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveError: null,
      });
    },

    applyScannedFace: (face, colors) => {
      const s = get();
      if (s.mode !== 'paint' || s.activeAnimation || colors.length !== 9) return;
      const faceOffset = FACE_ORDER.indexOf(face) * 9;
      if (faceOffset < 0) return;

      const prev = s.cubeState.slice();
      const next = s.cubeState.slice();
      let changed = false;

      for (let localIdx = 0; localIdx < 9; localIdx++) {
        const globalIdx = faceOffset + localIdx;
        if (s.lockCenters && isCenterIndex(globalIdx)) continue;
        if (next[globalIdx] !== colors[localIdx]) {
          next[globalIdx] = colors[localIdx];
          changed = true;
        }
      }

      if (!changed) return;

      const nextValidation = recomputeValidation(next);
      playPaintTapSound(s.soundEnabled);
      if (!s.validation.valid && nextValidation.valid) {
        playSuccessChime(s.soundEnabled);
      }

      set({
        cubeState: next,
        paintWizardActive: false,
        paintHistory: [...s.paintHistory.slice(-59), prev],
        validation: nextValidation,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveError: null,
      });
    },

    undoPaint: () => {
      const s = get();
      if (s.paintHistory.length === 0 || s.activeAnimation) return;
      const prev = s.paintHistory[s.paintHistory.length - 1];
      set({
        cubeState: prev,
        paintHistory: s.paintHistory.slice(0, -1),
        validation: recomputeValidation(prev),
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveError: null,
      });
    },

    resetSolved: () => {
      const s = get();
      const solved = createSolvedCube();
      set({
        cubeState: solved,
        paintWizardActive: false,
        paintHistory: [...s.paintHistory.slice(-59), s.cubeState.slice()],
        selectedStickerIndex: null,
        validation: recomputeValidation(solved),
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        solveError: null,
      });
    },

    clearStickers: () => {
      const s = get();
      const blank = createBlankCube(s.lockCenters);
      set({
        mode: 'paint',
        cubeState: blank,
        paintHistory: [...s.paintHistory.slice(-59), s.cubeState.slice()],
        paintWizardStep: 0,
        selectedStickerIndex: s.paintWizardActive ? WIZARD_SEQUENCE[0].faceletIndex : null,
        validation: recomputeValidation(blank),
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        solveError: null,
      });
    },

    scrambleCube: () => {
      const s = get();
      if (s.activeAnimation) return;
      const base = createSolvedCube();
      const scramble = generateScramble(20);
      const scrambled = applyMoves(base, scramble);
      emitTurnSound(scramble[0]);
      set({
        cubeState: scrambled,
        paintWizardActive: false,
        paintHistory: [...s.paintHistory.slice(-59), s.cubeState.slice()],
        selectedStickerIndex: null,
        validation: recomputeValidation(scrambled),
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        isPlaying: false,
        solveError: null,
      });
    },

    setSolverAlgorithm: (alg) => set({ solverAlgorithm: alg }),

    solveCurrentCube: async () => {
      const s = get();
      if (s.isSolving) return;

      // Jump back to solutionStartState if user re-solves mid-playback? No, solve current cubeState directly!
      const validation = validateCube(s.cubeState, s.language);
      if (!validation.valid) {
        set({
          validation,
          solveError:
            validation.issues[0]?.title ??
            (s.language === 'en' ? 'Invalid cube state.' : 'Khối Rubik chưa hợp lệ.'),
        });
        return;
      }

      if (isSolvedCube(s.cubeState)) {
        set({
          mode: 'solve',
          validation,
          solutionStartState: s.cubeState.slice(),
          solutionMoves: [],
          solutionStages: null,
          playbackIndex: 0,
          isPlaying: false,
          solveDurationMs: 0,
          solveError: null,
        });
        return;
      }

      set({
        isSolving: true,
        solveError: null,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
      });

      const snapshot = s.cubeState.slice();

      try {
        if (s.solverAlgorithm !== 'kociemba') {
          const t0 = performance.now();
          const sol =
            s.solverAlgorithm === 'cfop'
              ? solveCFOP(snapshot, 'W')
              : s.solverAlgorithm === 'zz'
              ? solveZZ(snapshot, 'W')
              : s.solverAlgorithm === 'roux'
              ? solveRoux(snapshot, 'W')
              : solveLBL(snapshot, 'W');
          const durationMs = Math.round(performance.now() - t0);
          set({
            mode: 'solve',
            isSolving: false,
            solutionStartState: snapshot,
            solutionMoves: sol.moves,
            solutionStages: sol.stages,
            playbackIndex: 0,
            solveDurationMs: durationMs,
            solveError: null,
          });
        } else {
          const faceletStr = toKociembaString(snapshot);
          const result = await kociembaClient.solve(faceletStr, 22);
          set({
            mode: 'solve',
            isSolving: false,
            solverReady: true,
            solutionStartState: snapshot,
            solutionMoves: result.moves,
            solutionStages: null,
            playbackIndex: 0,
            solveDurationMs: result.durationMs,
            solveError: null,
          });
        }
      } catch (err) {
        set({
          isSolving: false,
          solveError: err instanceof Error ? err.message : 'Không thể tìm lời giải.',
        });
      }
    },

    clearSolution: () => {
      set({
        isPlaying: false,
        activeAnimation: null,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveDurationMs: null,
        solveError: null,
      });
    },

    setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),

    togglePlay: () => {
      const s = get();
      if (s.solutionMoves.length === 0) return;

      if (s.isPlaying) {
        set({ isPlaying: false });
        return;
      }

      // If already at the end, restart from step 0 before playing
      let startState = s.cubeState;
      let startIdx = s.playbackIndex;
      if (startIdx >= s.solutionMoves.length && s.solutionStartState) {
        startState = s.solutionStartState.slice();
        startIdx = 0;
      }

      if (s.activeAnimation) {
        set({ isPlaying: true });
        return;
      }

      const move = s.solutionMoves[startIdx];
      emitTurnSound(move);
      set({
        cubeState: startState,
        playbackIndex: startIdx,
        isPlaying: true,
        activeAnimation: {
          id: s.nextAnimId,
          move,
          kind: 'playback-forward',
        },
        nextAnimId: s.nextAnimId + 1,
      });
    },

    stopPlay: () => set({ isPlaying: false }),

    stepForward: () => {
      const s = get();
      if (s.activeAnimation || s.playbackIndex >= s.solutionMoves.length) return;
      const move = s.solutionMoves[s.playbackIndex];
      emitTurnSound(move);
      set({
        isPlaying: false,
        activeAnimation: {
          id: s.nextAnimId,
          move,
          kind: 'playback-forward',
        },
        nextAnimId: s.nextAnimId + 1,
      });
    },

    stepBackward: () => {
      const s = get();
      if (s.activeAnimation || s.playbackIndex <= 0) return;
      const moveToUndo = s.solutionMoves[s.playbackIndex - 1];
      const inv = invertMove(moveToUndo);
      emitTurnSound(inv);
      set({
        isPlaying: false,
        activeAnimation: {
          id: s.nextAnimId,
          move: inv,
          kind: 'playback-backward',
        },
        nextAnimId: s.nextAnimId + 1,
      });
    },

    jumpToStep: (stepIndex) => {
      const s = get();
      if (!s.solutionStartState) return;
      const clamped = Math.max(0, Math.min(stepIndex, s.solutionMoves.length));
      const targetState = applyMoves(s.solutionStartState, s.solutionMoves.slice(0, clamped));
      set({
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        cubeState: targetState,
        playbackIndex: clamped,
        validation: recomputeValidation(targetState),
      });
    },

    enqueueManualMove: (move) => {
      const s = get();
      // In paint mode, allow manual turns too (great for testing Sprint 1 / moving stickers) unless user is painting blank cube
      if (s.isPlaying) return;

      if (s.activeAnimation) {
        set({
          manualQueue: [...s.manualQueue, { move, recordInPractice: s.mode === 'learn' }],
        });
        return;
      }

      emitTurnSound(move);
      set({
        practiceHintMove: null,
        activeAnimation: {
          id: s.nextAnimId,
          move,
          kind: 'manual',
        },
        nextAnimId: s.nextAnimId + 1,
      });
    },

    completeActiveAnimation: () => {
      const s = get();
      const anim = s.activeAnimation;
      if (!anim) return;

      const nextCube = applyMove(s.cubeState, anim.move);
      // Rigid face turns preserve validity of an already-valid cube during playback
      const nextValidation =
        s.validation.valid && (anim.kind === 'playback-forward' || anim.kind === 'playback-backward')
          ? s.validation
          : recomputeValidation(nextCube);

      if (anim.kind === 'playback-forward') {
        const nextIdx = s.playbackIndex + 1;
        const shouldContinue = s.isPlaying && nextIdx < s.solutionMoves.length;
        if (shouldContinue) {
          emitTurnSound(s.solutionMoves[nextIdx]);
        } else if (
          nextIdx >= s.solutionMoves.length &&
          (s.mode === 'solve' || s.mode === 'timer') &&
          isSolvedCube(nextCube)
        ) {
          playSuccessChime(s.soundEnabled);
        }
        set({
          cubeState: nextCube,
          validation: nextValidation,
          playbackIndex: nextIdx,
          isPlaying: shouldContinue,
          activeAnimation: shouldContinue
            ? {
                id: s.nextAnimId,
                move: s.solutionMoves[nextIdx],
                kind: 'playback-forward',
              }
            : null,
          nextAnimId: shouldContinue ? s.nextAnimId + 1 : s.nextAnimId,
        });
        return;
      }

      if (anim.kind === 'playback-backward') {
        const nextIdx = Math.max(0, s.playbackIndex - 1);
        set({
          cubeState: nextCube,
          validation: nextValidation,
          playbackIndex: nextIdx,
          isPlaying: false,
          activeAnimation: null,
        });
        return;
      }

      // Manual move finished
      const nextQueue = s.manualQueue.slice();
      const nextQueued = nextQueue.shift();
      const isPractice = s.mode === 'learn' && s.learnSubMode === 'practice';
      const wasPracticeComplete =
        isPractice && isLearningStepCompleted(s.activeLessonStep, s.cubeState, s.activeLearningTrack);
      const nowPracticeComplete =
        isPractice && isLearningStepCompleted(s.activeLessonStep, nextCube, s.activeLearningTrack);
      const solvedNowInSolveMode =
        (s.mode === 'solve' || s.mode === 'timer') && !isSolvedCube(s.cubeState) && isSolvedCube(nextCube);

      if ((!wasPracticeComplete && nowPracticeComplete) || solvedNowInSolveMode) {
        playSuccessChime(s.soundEnabled);
      }
      if (nextQueued) {
        emitTurnSound(nextQueued.move);
      }

      set({
        cubeState: nextCube,
        validation: nextValidation,
        paintHistory:
          s.mode === 'paint' ? [...s.paintHistory.slice(-59), s.cubeState.slice()] : s.paintHistory,
        practiceMovesUsed: isPractice ? s.practiceMovesUsed + 1 : s.practiceMovesUsed,
        manualQueue: nextQueue,
        activeAnimation: nextQueued
          ? {
              id: s.nextAnimId,
              move: nextQueued.move,
              kind: 'manual',
            }
          : null,
        nextAnimId: nextQueued ? s.nextAnimId + 1 : s.nextAnimId,
      });
    },

    selectLearningTrack: (trackId) => {
      const s = get();
      const lessons = getTrackLessons(trackId);
      const lesson = lessons[0];
      const base = createLearningSolvedCube();
      const nextCube =
        s.learnSubMode === 'practice'
          ? generatePracticeStateForStep(1, trackId)
          : applyMoves(base, lesson.demoSetupMoves);
      set({
        activeLearningTrack: trackId,
        activeLessonStep: 1,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        cubeState: nextCube,
        practiceInitialState: nextCube,
        practiceMovesUsed: 0,
        practiceHintMove: null,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        validation: recomputeValidation(nextCube),
      });
    },

    selectLessonStep: (step) => {
      const s = get();
      const track = s.activeLearningTrack;
      const lessons = getTrackLessons(track);
      const lesson = lessons[step - 1] ?? lessons[0];
      const base = createLearningSolvedCube();
      const nextCube =
        s.learnSubMode === 'practice'
          ? generatePracticeStateForStep(step, track)
          : applyMoves(base, lesson.demoSetupMoves);
      set({
        activeLessonStep: step,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        cubeState: nextCube,
        practiceInitialState: nextCube,
        practiceMovesUsed: 0,
        practiceHintMove: null,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        validation: recomputeValidation(nextCube),
      });
    },

    setLearnSubMode: (subMode) => {
      const s = get();
      const track = s.activeLearningTrack;
      const lessons = getTrackLessons(track);
      const lesson = lessons[s.activeLessonStep - 1] ?? lessons[0];
      const base = createLearningSolvedCube();
      const nextCube =
        subMode === 'practice'
          ? generatePracticeStateForStep(s.activeLessonStep, track)
          : applyMoves(base, lesson.demoSetupMoves);
      set({
        learnSubMode: subMode,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        cubeState: nextCube,
        practiceInitialState: nextCube,
        practiceMovesUsed: 0,
        practiceHintMove: null,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        validation: recomputeValidation(nextCube),
      });
    },

    toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),

    resetPracticeExercise: (randomize = true) => {
      const s = get();
      const nextCube = randomize
        ? generatePracticeStateForStep(s.activeLessonStep, s.activeLearningTrack)
        : s.practiceInitialState.slice();
      set({
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        cubeState: nextCube,
        practiceInitialState: nextCube,
        practiceMovesUsed: 0,
        practiceHintMove: null,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        validation: recomputeValidation(nextCube),
      });
    },

    runLessonDemo: (customMoves) => {
      const s = get();
      const track = s.activeLearningTrack;
      const lessons = getTrackLessons(track);
      const lesson = lessons[s.activeLessonStep - 1] ?? lessons[0];
      const base = createLearningSolvedCube();
      const startState = customMoves
        ? applyMoves(base, customMoves.slice().reverse().map(invertMove))
        : applyMoves(base, lesson.demoSetupMoves);

      let demoMoves: Move[];
      if (customMoves && customMoves.length > 0) {
        demoMoves = customMoves;
      } else if (track === 'drills') {
        demoMoves = parseMoveSequence(lesson.algorithms[0].moves);
      } else {
        const sol =
          track === 'cfop'
            ? solveCFOP(startState, 'W')
            : track === 'roux'
            ? solveRoux(startState, 'W')
            : solveLBL(startState, 'W');
        const stageMoves = sol.stages[s.activeLessonStep - 1]?.moves ?? [];
        demoMoves = stageMoves.length > 0 ? stageMoves : sol.moves;
      }

      if (demoMoves.length === 0) return;

      emitTurnSound(demoMoves[0]);
      set({
        learnSubMode: 'demo',
        cubeState: startState,
        solutionStartState: startState.slice(),
        solutionMoves: demoMoves,
        solutionStages: null,
        playbackIndex: 0,
        isPlaying: true,
        activeAnimation: {
          id: s.nextAnimId,
          move: demoMoves[0],
          kind: 'playback-forward',
        },
        nextAnimId: s.nextAnimId + 1,
        validation: recomputeValidation(startState),
      });
    },

    requestPracticeHint: () => {
      const s = get();
      const track = s.activeLearningTrack;
      if (s.mode !== 'learn' || s.learnSubMode !== 'practice') return;
      if (isLearningStepCompleted(s.activeLessonStep, s.cubeState, track)) {
        set({ practiceHintMove: null });
        return;
      }
      try {
        if (track === 'drills') {
          const lesson = getTrackLessons('drills')[s.activeLessonStep - 1];
          const algMoves = parseMoveSequence(lesson.algorithms[0].moves);
          const base = createLearningSolvedCube();
          // Check if current state matches progress along algMoves from startState
          const startState = applyMoves(base, lesson.demoSetupMoves);
          let matchedMove: Move | null = null;
          let probe = startState.slice();
          for (let i = 0; i < algMoves.length; i++) {
            if (probe.every((c, idx) => c === s.cubeState[idx])) {
              matchedMove = algMoves[i];
              break;
            }
            probe = applyMove(probe, algMoves[i]);
          }
          if (matchedMove) {
            set({ practiceHintMove: matchedMove });
            return;
          }
        }

        const sol =
          track === 'roux'
            ? solveRoux(s.cubeState, 'W')
            : track === 'cfop' || track === 'drills'
            ? solveCFOP(s.cubeState, 'W')
            : solveLBL(s.cubeState, 'W');
        const firstNonEmpty = sol.stages.find((st) => st.moves.length > 0);
        const hintMove = firstNonEmpty?.moves[0] ?? sol.moves[0] ?? null;
        set({ practiceHintMove: hintMove });
      } catch {
        set({ practiceHintMove: null });
      }
    },

    requestCameraView: (target) =>
      set({ cameraRequest: { target, nonce: Date.now() + Math.random() } }),

    previewGuideMove: (move, resetFirst = false) => {
      const s = get();
      if (s.activeAnimation) return;
      const baseCube = resetFirst ? createSolvedCube() : s.cubeState;
      emitTurnSound(move);
      set({
        cubeState: baseCube,
        isPlaying: false,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        guidePreviewMove: move,
        activeAnimation: {
          id: s.nextAnimId,
          move,
          kind: 'manual',
        },
        nextAnimId: s.nextAnimId + 1,
        validation: recomputeValidation(baseCube),
      });
    },

    runGuideSequence: (moves, resetFirst = true) => {
      if (moves.length === 0) return;
      const s = get();
      const startState = resetFirst ? createSolvedCube() : s.cubeState.slice();
      emitTurnSound(moves[0]);
      set({
        cubeState: startState,
        solutionStartState: startState.slice(),
        solutionMoves: moves,
        solutionStages: null,
        playbackIndex: 0,
        guidePreviewMove: null,
        manualQueue: [],
        isPlaying: true,
        activeAnimation: {
          id: s.nextAnimId,
          move: moves[0],
          kind: 'playback-forward',
        },
        nextAnimId: s.nextAnimId + 1,
        validation: recomputeValidation(startState),
      });
    },

    resetGuideCube: () => {
      const solved = createSolvedCube();
      set({
        cubeState: solved,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        guidePreviewMove: null,
        validation: recomputeValidation(solved),
      });
    },

    openOllPllCase: (setupMoves, algMoves, autoPlay = false, playSetupFromSolved = false) => {
      const s = get();
      const base = createLearningSolvedCube();
      const startState = playSetupFromSolved ? base : applyMoves(base, setupMoves);
      const sequence = playSetupFromSolved ? setupMoves : algMoves;
      const shouldPlay = autoPlay && sequence.length > 0;
      if (shouldPlay) {
        emitTurnSound(sequence[0]);
      }
      set({
        cubeState: startState,
        solutionStartState: startState.slice(),
        solutionMoves: sequence,
        solutionStages: null,
        playbackIndex: 0,
        isPlaying: shouldPlay,
        manualQueue: [],
        guidePreviewMove: null,
        activeAnimation: shouldPlay
          ? {
              id: s.nextAnimId,
              move: sequence[0],
              kind: 'playback-forward',
            }
          : null,
        nextAnimId: shouldPlay ? s.nextAnimId + 1 : s.nextAnimId,
        validation: recomputeValidation(startState),
      });
    },

    startPaintWizard: () => {
      const s = get();
      if (s.activeAnimation) return;
      const hasBlankSlots = s.cubeState.includes('X');
      const nextCube = hasBlankSlots ? s.cubeState.slice() : createBlankCube(true);
      const firstEmptyStep = WIZARD_SEQUENCE.findIndex((item) => nextCube[item.faceletIndex] === 'X');
      const targetStep = firstEmptyStep >= 0 ? firstEmptyStep : 0;
      const targetSlot = WIZARD_SEQUENCE[targetStep];

      set({
        mode: 'paint',
        lockCenters: true,
        cubeState: nextCube,
        paintHistory: hasBlankSlots ? s.paintHistory : [...s.paintHistory.slice(-59), s.cubeState.slice()],
        paintWizardActive: true,
        paintWizardStep: targetStep,
        selectedStickerIndex: targetSlot.faceletIndex,
        validation: recomputeValidation(nextCube),
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveError: null,
        cameraRequest: { target: targetSlot.face, nonce: Date.now() + Math.random() },
      });
    },

    stopPaintWizard: () =>
      set({
        paintWizardActive: false,
        selectedStickerIndex: null,
        cameraRequest: { target: 'ISO', nonce: Date.now() + Math.random() },
      }),

    paintWizardSetStep: (step, snapCamera = true) => {
      const s = get();
      const clamped = Math.max(0, Math.min(WIZARD_SEQUENCE.length - 1, step));
      const prevSlot = WIZARD_SEQUENCE[s.paintWizardStep];
      const nextSlot = WIZARD_SEQUENCE[clamped];
      set({
        paintWizardStep: clamped,
        selectedStickerIndex: nextSlot.faceletIndex,
        ...(snapCamera && (!prevSlot || prevSlot.face !== nextSlot.face)
          ? { cameraRequest: { target: nextSlot.face, nonce: Date.now() + Math.random() } }
          : {}),
      });
    },

    paintWizardSelectFace: (face) => {
      const s = get();
      const faceSlots = WIZARD_SEQUENCE.filter((item) => item.face === face);
      if (faceSlots.length === 0) return;
      const firstBlank = faceSlots.find((item) => s.cubeState[item.faceletIndex] === 'X');
      const chosen = firstBlank ?? faceSlots[0];
      set({
        paintWizardActive: true,
        paintWizardStep: chosen.step,
        selectedStickerIndex: chosen.faceletIndex,
        cameraRequest: { target: face, nonce: Date.now() + Math.random() },
      });
    },

    paintWizardAssignColor: (color) => {
      const s = get();
      if (s.mode !== 'paint' || s.activeAnimation || !s.paintWizardActive) return;
      const slot = WIZARD_SEQUENCE[s.paintWizardStep];
      if (!slot) return;

      const prev = s.cubeState.slice();
      const next = s.cubeState.slice();
      next[slot.faceletIndex] = color;
      const nextValidation = recomputeValidation(next);
      playPaintTapSound(s.soundEnabled);

      const nextStep = s.paintWizardStep + 1;
      const finishedAllSlots = nextStep >= WIZARD_SEQUENCE.length;

      if (finishedAllSlots) {
        if (nextValidation.valid) {
          playSuccessChime(s.soundEnabled);
        }
        set({
          cubeState: next,
          selectedColor: color,
          paintHistory: [...s.paintHistory.slice(-59), prev],
          validation: nextValidation,
          paintWizardActive: false,
          selectedStickerIndex: null,
          solutionStartState: null,
          solutionMoves: [],
          solutionStages: null,
          playbackIndex: 0,
          solveError: null,
          cameraRequest: { target: 'ISO', nonce: Date.now() + Math.random() },
        });
        return;
      }

      const nextSlot = WIZARD_SEQUENCE[nextStep];
      if (!s.validation.valid && nextValidation.valid) {
        playSuccessChime(s.soundEnabled);
      }

      set({
        cubeState: next,
        selectedColor: color,
        paintHistory: [...s.paintHistory.slice(-59), prev],
        validation: nextValidation,
        paintWizardStep: nextStep,
        selectedStickerIndex: nextSlot.faceletIndex,
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveError: null,
        ...(nextSlot.face !== slot.face
          ? { cameraRequest: { target: nextSlot.face, nonce: Date.now() + Math.random() } }
          : {}),
      });
    },

    nextTimerScramble: () => {
      const nextScramble = generateScramble(20);
      const nextCube = applyMoves(createSolvedCube(), nextScramble);
      set({
        timerScrambleMoves: nextScramble,
        cubeState: nextCube,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        validation: recomputeValidation(nextCube),
      });
    },

    addTimerSolve: (timeMs, penalty = 'OK') => {
      const s = get();
      const record: TimerSolveRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timeMs: Math.max(10, Math.round(timeMs)),
        penalty,
        scramble: s.timerScrambleMoves.join(' '),
        timestamp: Date.now(),
      };
      const updatedSolves = [record, ...s.timerSolves].slice(0, 200);
      persistTimerSolves(updatedSolves);

      const nextScramble = generateScramble(20);
      const nextCube = applyMoves(createSolvedCube(), nextScramble);

      set({
        timerSolves: updatedSolves,
        timerScrambleMoves: nextScramble,
        cubeState: nextCube,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveDurationMs: null,
        solveError: null,
        validation: recomputeValidation(nextCube),
      });
    },

    updateTimerSolvePenalty: (id, penalty) => {
      const s = get();
      const updatedSolves = s.timerSolves.map((item) =>
        item.id === id ? { ...item, penalty } : item,
      );
      persistTimerSolves(updatedSolves);
      set({ timerSolves: updatedSolves });
    },

    deleteTimerSolve: (id) => {
      const s = get();
      const updatedSolves = s.timerSolves.filter((item) => item.id !== id);
      persistTimerSolves(updatedSolves);
      set({ timerSolves: updatedSolves });
    },

    clearTimerSolves: () => {
      persistTimerSolves([]);
      set({ timerSolves: [] });
    },

    toggleTimerInspection: () => {
      const next = !get().timerInspectionEnabled;
      safeSetStorage(TIMER_INSPECTION_STORAGE_KEY, next ? 'on' : 'off');
      set({ timerInspectionEnabled: next });
    },

    loadTimerScrambleToCube: (scrambleStr) => {
      const moves = parseMoveSequence(scrambleStr);
      if (moves.length === 0) return;
      const nextCube = applyMoves(createSolvedCube(), moves);
      set({
        timerScrambleMoves: moves,
        cubeState: nextCube,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        solutionStartState: null,
        solutionMoves: [],
        solutionStages: null,
        playbackIndex: 0,
        solveDurationMs: null,
        solveError: null,
        validation: recomputeValidation(nextCube),
        cameraRequest: { target: 'ISO', nonce: Date.now() },
      });
    },

    solveTimerScramble: async (algorithmOverride, scrambleStrOverride) => {
      const s = get();
      if (s.isSolving) return;

      const alg = algorithmOverride ?? s.solverAlgorithm;
      let targetScrambleMoves = s.timerScrambleMoves;
      let snapshot: CubeState;

      if (scrambleStrOverride) {
        const parsed = parseMoveSequence(scrambleStrOverride);
        if (parsed.length > 0) {
          targetScrambleMoves = parsed;
        }
        snapshot = applyMoves(createSolvedCube(), targetScrambleMoves);
      } else if (s.solutionStartState && isSolvedCube(s.cubeState)) {
        snapshot = s.solutionStartState.slice();
      } else if (!isSolvedCube(s.cubeState)) {
        snapshot = s.cubeState.slice();
      } else {
        snapshot = applyMoves(createSolvedCube(), targetScrambleMoves);
      }

      set({
        solverAlgorithm: alg,
        timerScrambleMoves: targetScrambleMoves,
        cubeState: snapshot.slice(),
        isSolving: true,
        solveError: null,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
      });

      try {
        if (alg !== 'kociemba') {
          const t0 = performance.now();
          const sol =
            alg === 'cfop'
              ? solveCFOP(snapshot, 'W')
              : alg === 'zz'
              ? solveZZ(snapshot, 'W')
              : alg === 'roux'
              ? solveRoux(snapshot, 'W')
              : solveLBL(snapshot, 'W');
          const durationMs = Math.max(1, Math.round(performance.now() - t0));
          set({
            isSolving: false,
            cubeState: snapshot.slice(),
            solutionStartState: snapshot,
            solutionMoves: sol.moves,
            solutionStages: sol.stages,
            playbackIndex: 0,
            solveDurationMs: durationMs,
            solveError: null,
            validation: recomputeValidation(snapshot),
          });
        } else {
          const faceletStr = toKociembaString(snapshot);
          const result = await kociembaClient.solve(faceletStr, 22);
          set({
            isSolving: false,
            solverReady: true,
            cubeState: snapshot.slice(),
            solutionStartState: snapshot,
            solutionMoves: result.moves,
            solutionStages: null,
            playbackIndex: 0,
            solveDurationMs: result.durationMs,
            solveError: null,
            validation: recomputeValidation(snapshot),
          });
        }
      } catch (err) {
        set({
          isSolving: false,
          solveError: err instanceof Error ? err.message : 'Không thể tìm lời giải.',
        });
      }
    },

    applyBenchmarkSolution: (algorithm, snapshot, moves, stages, durationMs) => {
      const cloned = snapshot.slice();
      set({
        mode: 'solve',
        solverAlgorithm: algorithm,
        cubeState: cloned,
        solutionStartState: cloned.slice(),
        solutionMoves: moves,
        solutionStages: stages,
        playbackIndex: 0,
        solveDurationMs: durationMs,
        solveError: null,
        isPlaying: false,
        activeAnimation: null,
        manualQueue: [],
        validation: recomputeValidation(cloned),
        cameraRequest: { target: 'ISO', nonce: Date.now() },
      });
    },
  };
});

export type { SolidColor };
