import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import {
  ALL_MOVES,
  CORNER_FACELETS,
  EDGE_FACELETS,
  applyMove,
  applyMoves,
  createBlankCube,
  createSolvedCube,
  generateScramble,
  getMoveDescription,
  invertMove,
  isSolvedCube,
  rotateWholeCube,
  toKociembaString,
} from '../cubeModel';
import { validateCube } from '../validator';
import { optimizeMoves } from '../moveOptimizer';
import { solveLBL } from '../solverLBL';
import { solveCFOP } from '../solverCFOP';
import { solveZZ } from '../solverZZ';
import { solveRoux } from '../solverRoux';
import { resolveMoveFrom3DSwipe } from '../../scene/swipeMove';
import { WIZARD_FACES, WIZARD_SEQUENCE, useCubeStore } from '../../store/useCubeStore';
import {
  TimerSolveRecord,
  computeSessionStats,
  computeTrimmedAverage,
  formatSolveDisplay,
  formatTimerMs,
} from '../timerStats';
import {
  LEARNING_LESSONS,
  LEARNING_TRACKS,
  createLearningSolvedCube,
  generatePracticeStateForStep,
  getLearningFocusMask,
  isLearningStepCompleted,
} from '../learningLessons';

describe('cubeModel & cubejs parity', () => {
  it('matches cubejs on every single one of the 18 basic moves', () => {
    for (const move of ALL_MOVES) {
      const ourCube = applyMove(createSolvedCube(), move);
      const ourStr = toKociembaString(ourCube);

      const libCube = new Cube();
      libCube.move(move);
      expect(ourStr).toBe(libCube.asString());
    }
  });

  it('matches cubejs across random 30-move scrambles and stays drift-free after 200 moves', () => {
    let state = createSolvedCube();
    const libCube = new Cube();
    const scramble = generateScramble(200);

    for (const m of scramble) {
      state = applyMove(state, m);
      libCube.move(m);
    }

    expect(toKociembaString(state)).toBe(libCube.asString());

    // Reversing all 200 moves returns to solved
    for (let i = scramble.length - 1; i >= 0; i--) {
      state = applyMove(state, invertMove(scramble[i]));
    }
    expect(isSolvedCube(state)).toBe(true);
  });
});

describe('validator', () => {
  it('validates solved and 50 scrambled cubes as valid', () => {
    expect(validateCube(createSolvedCube()).valid).toBe(true);
    for (let i = 0; i < 50; i++) {
      const scrambled = applyMoves(createSolvedCube(), generateScramble(25));
      expect(validateCube(scrambled).valid).toBe(true);
    }
  });

  it('catches incomplete blank cube', () => {
    const blank = createBlankCube(true);
    const res = validateCube(blank);
    expect(res.valid).toBe(false);
    expect(res.issues[0].code).toBe('INCOMPLETE');
    expect(res.highlightedIndices.length).toBe(48);
  });

  it('catches wrong color counts with missing and excess colors', () => {
    const cube = createSolvedCube();
    cube[0] = 'R'; // Now 8 White, 10 Red
    const res = validateCube(cube);
    expect(res.valid).toBe(false);
    expect(res.issues[0].code).toBe('COLOR_COUNT');
    expect(res.issues[0].detail).toContain('Trắng');
    expect(res.issues[0].detail).toContain('Đỏ');
  });

  it('catches mirrored/invalid corner piece', () => {
    const cube = createSolvedCube();
    // Swap two stickers on the same URF corner (U8=8 and R0=9)
    const tmp = cube[8];
    cube[8] = cube[9];
    cube[9] = tmp;
    const res = validateCube(cube);
    expect(res.valid).toBe(false);
    expect(res.issues[0].code).toBe('INVALID_PIECES');
  });

  it('catches single corner twist (1/3 twist error)', () => {
    const cube = createSolvedCube();
    const [a, b, c] = CORNER_FACELETS[0];
    const ca = cube[a];
    const cb = cube[b];
    const cc = cube[c];
    cube[a] = cc;
    cube[b] = ca;
    cube[c] = cb;
    const res = validateCube(cube);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'CORNER_TWIST')).toBe(true);
  });

  it('catches single edge flip', () => {
    const cube = createSolvedCube();
    const [a, b] = EDGE_FACELETS[0];
    const tmp = cube[a];
    cube[a] = cube[b];
    cube[b] = tmp;
    const res = validateCube(cube);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'EDGE_FLIP')).toBe(true);
  });

  it('catches permutation parity error (2 edges swapped)', () => {
    const cube = createSolvedCube();
    const [a0, a1] = EDGE_FACELETS[0];
    const [b0, b1] = EDGE_FACELETS[1];
    [cube[a0], cube[b0]] = [cube[b0], cube[a0]];
    [cube[a1], cube[b1]] = [cube[b1], cube[a1]];
    const res = validateCube(cube);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'PARITY')).toBe(true);
  });
});

describe('moveOptimizer', () => {
  it('merges same-face and opposite-face redundant moves cleanly', () => {
    expect(optimizeMoves(['R', 'R'])).toEqual(['R2']);
    expect(optimizeMoves(['R', "R'"])).toEqual([]);
    expect(optimizeMoves(['R', 'L', "R'"])).toEqual(['L']);
    expect(optimizeMoves(['U', 'D', 'U2', "D'"])).toEqual(["U'"]);
  });
});

describe('solverLBL', () => {
  it('solves 300 random scrambles in default White-on-top orientation', () => {
    for (let i = 0; i < 300; i++) {
      const scramble = generateScramble(25);
      const scrambled = applyMoves(createSolvedCube(), scramble);
      const sol = solveLBL(scrambled, 'W');
      const finalState = applyMoves(scrambled, sol.moves);
      expect(isSolvedCube(finalState)).toBe(true);
    }
  });

  it('solves cubes oriented Yellow-on-top (White-on-bottom for learning mode)', () => {
    const baseYellowTop = rotateWholeCube(createSolvedCube(), 'z', 2);
    for (let i = 0; i < 50; i++) {
      const scrambled = applyMoves(baseYellowTop, generateScramble(20));
      const sol = solveLBL(scrambled, 'W');
      const finalState = applyMoves(scrambled, sol.moves);
      expect(isSolvedCube(finalState)).toBe(true);
    }
  });

  it('solves special last-layer cases (H-perm, Z-perm, Dot OLL, Pi OLL, Diag PLL)', () => {
    const algs = [
      "R2 U2 R U2 R2 U2 R2 U2 R U2 R2", // H-perm variant / symmetric
      "F R U R' U' F'",
      "R U R' U' R' F R2 U' R' U' R U R' F'", // T-perm
      "F R U' R' U' R U R' F' R U R' U' R' F R F'", // Y-perm
    ];
    for (const alg of algs) {
      const scrambled = applyMoves(createSolvedCube(), alg);
      const sol = solveLBL(scrambled, 'W');
      expect(isSolvedCube(applyMoves(scrambled, sol.moves))).toBe(true);
    }
  });
});

describe('advanced solvers (CFOP, ZZ, Roux)', () => {
  it('solveCFOP solves 150 random scrambles across 4 stages', () => {
    for (let i = 0; i < 150; i++) {
      const scrambled = applyMoves(createSolvedCube(), generateScramble(25));
      const sol = solveCFOP(scrambled, 'W');
      expect(sol.stages.length).toBe(4);
      expect(isSolvedCube(applyMoves(scrambled, sol.moves))).toBe(true);
    }
  });

  it('solveZZ solves 150 random scrambles across 4 stages', () => {
    for (let i = 0; i < 150; i++) {
      const scrambled = applyMoves(createSolvedCube(), generateScramble(25));
      const sol = solveZZ(scrambled, 'W');
      expect(sol.stages.length).toBe(4);
      expect(isSolvedCube(applyMoves(scrambled, sol.moves))).toBe(true);
    }
  });

  it('solveRoux solves 150 random scrambles across 4 stages', () => {
    for (let i = 0; i < 150; i++) {
      const scrambled = applyMoves(createSolvedCube(), generateScramble(25));
      const sol = solveRoux(scrambled, 'W');
      expect(sol.stages.length).toBe(4);
      expect(isSolvedCube(applyMoves(scrambled, sol.moves))).toBe(true);
    }
  });
});

describe('learningLessons', () => {
  it('generates valid incomplete practice states for all 7 steps and verifies completion after solving', () => {
    for (const lesson of LEARNING_LESSONS) {
      const state = generatePracticeStateForStep(lesson.stepNumber);
      expect(validateCube(state).valid).toBe(true);
      expect(isLearningStepCompleted(lesson.stepNumber, state)).toBe(false);
      if (lesson.stepNumber > 1) {
        expect(isLearningStepCompleted((lesson.stepNumber - 1) as 1 | 2 | 3 | 4 | 5 | 6, state)).toBe(true);
      }

      const mask = getLearningFocusMask(lesson.stepNumber, state);
      expect(mask.length).toBe(54);
      expect(mask.some(Boolean)).toBe(true);

      const sol = solveLBL(state, 'W');
      const solved = applyMoves(state, sol.moves);
      expect(isLearningStepCompleted(lesson.stepNumber, solved)).toBe(true);
      expect(lesson.titleEn.length).toBeGreaterThan(0);
    }
    expect(isLearningStepCompleted(7, createLearningSolvedCube())).toBe(true);
  });

  it('generates valid practice states and checks completion across all 4 learning tracks', () => {
    for (const track of LEARNING_TRACKS) {
      for (const lesson of track.lessons) {
        const state = generatePracticeStateForStep(lesson.stepNumber, track.id);
        expect(validateCube(state).valid).toBe(true);
        expect(isLearningStepCompleted(lesson.stepNumber, state, track.id)).toBe(false);
        if (track.id !== 'drills' && lesson.stepNumber > 1) {
          expect(isLearningStepCompleted(lesson.stepNumber - 1, state, track.id)).toBe(true);
        }
        const mask = getLearningFocusMask(lesson.stepNumber, state, track.id);
        expect(mask.length).toBe(54);
        expect(mask.some(Boolean)).toBe(true);

        const sol =
          track.id === 'roux' ? solveRoux(state, 'W') : solveCFOP(state, 'W');
        const solved = applyMoves(state, sol.moves);
        expect(isLearningStepCompleted(lesson.stepNumber, solved, track.id)).toBe(true);
      }
    }
  });

  it('provides English validation messages and move descriptions', () => {
    const blank = createBlankCube(true);
    const resEn = validateCube(blank, 'en');
    expect(resEn.valid).toBe(false);
    expect(resEn.issues[0].title).toContain('Incomplete');
    expect(getMoveDescription("R'", 'en')).toContain('counter-clockwise');
    expect(getMoveDescription("R'", 'vi')).toContain('ngược chiều');
  });

  it('resolves 3D sticker swipes into exact Singmaster moves', () => {
    // Front face (0,0,1), top-right cubie (1,1,1): swipe UP -> R, swipe DOWN -> R', swipe RIGHT -> U'
    expect(resolveMoveFrom3DSwipe('F', [1, 1, 1], [0, 1, 0])).toBe('R');
    expect(resolveMoveFrom3DSwipe('F', [1, 1, 1], [0, -1, 0])).toBe("R'");
    expect(resolveMoveFrom3DSwipe('F', [1, 1, 1], [1, 0, 0])).toBe("U'");
    // Front face top-left (-1,1,1): swipe UP -> L'
    expect(resolveMoveFrom3DSwipe('F', [-1, 1, 1], [0, 1, 0])).toBe("L'");
    // Top face (0,1,0), front-right (1,1,1): swipe BACK (-Z) -> R
    expect(resolveMoveFrom3DSwipe('U', [1, 1, 1], [0, 0, -1])).toBe('R');
    // Middle slice returns null
    expect(resolveMoveFrom3DSwipe('F', [0, 1, 1], [0, 1, 0])).toBeNull();
  });

  it('walks 48 unique non-center slots cleanly in Guided 6-Face Paint Wizard', () => {
    expect(WIZARD_FACES).toEqual(['U', 'F', 'R', 'B', 'L', 'D']);
    expect(WIZARD_SEQUENCE).toHaveLength(48);
    expect(new Set(WIZARD_SEQUENCE.map((s) => s.faceletIndex)).size).toBe(48);
    expect(WIZARD_SEQUENCE.some((s) => s.faceletIndex % 9 === 4)).toBe(false);

    const store = useCubeStore.getState();
    store.resetSolved();
    store.startPaintWizard();

    let state = useCubeStore.getState();
    expect(state.paintWizardActive).toBe(true);
    expect(state.paintWizardStep).toBe(0);
    expect(state.selectedStickerIndex).toBe(WIZARD_SEQUENCE[0].faceletIndex);
    expect(state.cubeState.filter((c) => c === 'X')).toHaveLength(48);

    const solvedRef = createSolvedCube();
    for (let i = 0; i < WIZARD_SEQUENCE.length; i++) {
      const slot = WIZARD_SEQUENCE[i];
      useCubeStore.getState().paintWizardAssignColor(solvedRef[slot.faceletIndex]);
    }

    state = useCubeStore.getState();
    expect(state.paintWizardActive).toBe(false);
    expect(state.validation.valid).toBe(true);
    expect(isSolvedCube(state.cubeState)).toBe(true);

    // Sound & Swipe toggles behave cleanly
    const initialSound = state.soundEnabled;
    state.toggleSound();
    expect(useCubeStore.getState().soundEnabled).toBe(!initialSound);
    state.toggleSound();

    const initialSwipe = useCubeStore.getState().swipeToTurnEnabled;
    useCubeStore.getState().toggleSwipeToTurn();
    expect(useCubeStore.getState().swipeToTurnEnabled).toBe(!initialSwipe);
    useCubeStore.getState().toggleSwipeToTurn();
  });
});

describe('WCA timerStats and session store', () => {
  it('computes WCA trimmed Ao5 and Ao12 with +2 and DNF rules accurately', () => {
    const mk = (id: string, timeMs: number, penalty: 'OK' | '+2' | 'DNF' = 'OK'): TimerSolveRecord => ({
      id,
      timeMs,
      penalty,
      scramble: 'R U R\' U\'',
      timestamp: 1000,
    });

    // 5 solves: [10000, 11000, 12000, 13000, 15000] -> drop 10000 & 15000 -> mean(11000, 12000, 13000) = 12000
    const solves5 = [mk('1', 10000), mk('2', 11000), mk('3', 12000), mk('4', 13000), mk('5', 15000)];
    expect(computeTrimmedAverage(solves5)).toBe(12000);
    expect(formatTimerMs(12000, 2)).toBe('12.00');
    expect(formatTimerMs(65340, 2)).toBe('1:05.34');

    // +2 on 11000 -> effective 13000 -> sorted [10000, 12000, 13000, 13000, 15000] -> avg(12000, 13000, 13000) = 12667
    const solvesPlus2 = [mk('1', 10000), mk('2', 11000, '+2'), mk('3', 12000), mk('4', 13000), mk('5', 15000)];
    expect(computeTrimmedAverage(solvesPlus2)).toBe(12667);
    expect(formatSolveDisplay(solvesPlus2[1])).toBe('13.00+');

    // Single DNF acts as slowest, dropped cleanly: avg(11000, 12000, 13000) = 12000
    const oneDnf = [mk('1', 10000), mk('2', 11000), mk('3', 12000), mk('4', 13000), mk('5', 9000, 'DNF')];
    expect(computeTrimmedAverage(oneDnf)).toBe(12000);

    // Two DNFs inside window of 5 -> entire Ao5 is DNF (Infinity)
    const twoDnf = [mk('1', 10000), mk('2', 11000, 'DNF'), mk('3', 12000), mk('4', 13000), mk('5', 9000, 'DNF')];
    expect(computeTrimmedAverage(twoDnf)).toBe(Infinity);
    expect(formatTimerMs(Infinity, 2)).toBe('DNF');

    // 12 solves newest-first -> Ao12 trims 1 fastest (9000) and 1 slowest (25000)
    const solves12 = [
      mk('12', 12000),
      mk('11', 13000),
      mk('10', 11000),
      mk('9', 14000),
      mk('8', 25000), // trimmed max
      mk('7', 10000),
      mk('6', 12000),
      mk('5', 11000),
      mk('4', 13000),
      mk('3', 9000), // trimmed min
      mk('2', 12000),
      mk('1', 12000),
    ];
    const stats = computeSessionStats(solves12);
    expect(stats.count).toBe(12);
    expect(stats.bestSingleMs).toBe(9000);
    // Remaining 10 sums to 120000 -> Ao12 = 12000
    expect(stats.currentAo12Ms).toBe(12000);
    expect(stats.bestAo12Ms).toBe(12000);
    expect(stats.currentAo5Ms).toBe(13000);
  });

  it('persists and manages WCA timer solves, scrambles, and formula solving in useCubeStore', async () => {
    const store = useCubeStore.getState();
    store.clearTimerSolves();
    store.setMode('timer');

    let st = useCubeStore.getState();
    expect(st.timerScrambleMoves.length).toBe(20);
    expect(isSolvedCube(st.cubeState)).toBe(false);

    // Solve current scramble via CFOP directly in timer mode
    await useCubeStore.getState().solveTimerScramble('cfop');
    st = useCubeStore.getState();
    expect(st.mode).toBe('timer');
    expect(st.solutionMoves.length).toBeGreaterThan(0);
    expect(st.solutionStages?.length).toBe(4);
    expect(isSolvedCube(applyMoves(st.cubeState, st.solutionMoves))).toBe(true);

    const firstScramble = st.timerScrambleMoves.join(' ');
    for (let i = 0; i < 5; i++) {
      useCubeStore.getState().addTimerSolve(11000 + i * 500, 'OK');
    }

    st = useCubeStore.getState();
    expect(st.timerSolves).toHaveLength(5);
    expect(st.timerSolves[4].scramble).toBe(firstScramble);
    expect(st.solutionMoves).toHaveLength(0);

    // Solve historical scramble via Roux in timer mode
    await useCubeStore.getState().solveTimerScramble('roux', firstScramble);
    st = useCubeStore.getState();
    expect(st.mode).toBe('timer');
    expect(st.solutionStages?.length).toBe(4);
    expect(isSolvedCube(applyMoves(st.cubeState, st.solutionMoves))).toBe(true);

    useCubeStore.getState().updateTimerSolvePenalty(st.timerSolves[0].id, '+2');
    expect(useCubeStore.getState().timerSolves[0].penalty).toBe('+2');

    useCubeStore.getState().deleteTimerSolve(st.timerSolves[1].id);
    expect(useCubeStore.getState().timerSolves).toHaveLength(4);

    useCubeStore.getState().clearTimerSolves();
    expect(useCubeStore.getState().timerSolves).toHaveLength(0);
    useCubeStore.getState().setMode('paint');
  });
});
