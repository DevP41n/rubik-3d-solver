import { describe, expect, it } from 'vitest';
import {
  CORNER_FACELETS,
  CubeState,
  EDGE_FACELETS,
  FACELETS,
  applyMove,
  applyMoves,
  parseMoveSequence,
} from '../cubeModel';
import { createLearningSolvedCube } from '../learningLessons';
import {
  F2L_CASES,
  OLL_CASES,
  PLL_CASES,
  computeF2lDiagram,
  computeOllDiagram,
  computePllDiagram,
  getInverseSetupMoves,
} from '../ollPllCatalog';

function assertOtherF2LIntact(state: CubeState, solved: CubeState): void {
  for (let i = 0; i < 54; i++) {
    const f = FACELETS[i];
    const isFRSlot = f.pos[0] === 1 && f.pos[2] === 1;
    if (f.pos[1] <= 0 && !isFRSlot) {
      expect(state[i], `Cross/other F2L slot broken at index ${i} (${f.face}${f.localIndex})`).toBe(
        solved[i],
      );
    }
  }
}

function f2lFRPairSignature(state: CubeState): string {
  // Identify exact slot & orientation of White-Green-Orange corner and Green-Orange edge
  let cornerSig = '';
  for (let slot = 0; slot < CORNER_FACELETS.length; slot++) {
    const cols = CORNER_FACELETS[slot].map((idx) => state[idx]);
    if (cols.includes('W') && cols.includes('G') && cols.includes('O')) {
      cornerSig = `C${slot}:${cols.join('')}`;
      break;
    }
  }
  let edgeSig = '';
  for (let slot = 0; slot < EDGE_FACELETS.length; slot++) {
    const cols = EDGE_FACELETS[slot].map((idx) => state[idx]);
    if (cols.includes('G') && cols.includes('O')) {
      edgeSig = `E${slot}:${cols.join('')}`;
      break;
    }
  }
  return `${cornerSig}|${edgeSig}`;
}

function assertF2LIntact(state: CubeState, solved: CubeState): void {
  for (let i = 0; i < 54; i++) {
    if (FACELETS[i].pos[1] <= 0) {
      expect(state[i], `F2L broken at sticker index ${i} (${FACELETS[i].face}${FACELETS[i].localIndex})`).toBe(
        solved[i],
      );
    }
  }
}

/**
 * Canonical AUF-invariant binary mask signature of Yellow stickers across U(0..8) and top side rows,
 * normalized over the 4 U rotations so duplicate OLL cases are caught even if rotated.
 */
function canonicalOllSignature(state: CubeState): string {
  const candidates: string[] = [];
  let s = state.slice();
  for (let r = 0; r < 4; r++) {
    const mask = [
      ...Array.from({ length: 9 }, (_, i) => (s[i] === 'Y' ? '1' : '0')),
      ...[47, 46, 45, 11, 10, 9, 18, 19, 20, 36, 37, 38].map((idx) => (s[idx] === 'Y' ? '1' : '0')),
    ].join('');
    candidates.push(mask);
    s = applyMove(s, 'U');
  }
  return candidates.sort()[0];
}

/**
 * Canonical AUF-invariant PLL signature: normalize pre-U and post-U (map side colors cleanly).
 */
function canonicalPllSignature(state: CubeState): string {
  const ringIndices = [47, 46, 45, 11, 10, 9, 20, 19, 18, 38, 37, 36]; // clockwise around U
  const candidates: string[] = [];
  let s = state.slice();
  for (let r = 0; r < 4; r++) {
    // Map colors relative to first corner's color to ignore U rotation alignment
    const map = new Map<string, string>();
    const ring = ringIndices.map((idx) => s[idx]);
    for (const c of ring) {
      if (!map.has(c)) map.set(c, String(map.size));
    }
    candidates.push(ring.map((c) => map.get(c)!).join(''));
    s = applyMove(s, 'U');
  }
  return candidates.sort()[0];
}

describe('F2L, OLL & PLL Complete Catalog Mathematical Verification', () => {
  it('contains all 41 unique F2L, 57 unique OLL, and 21 unique PLL cases', () => {
    expect(F2L_CASES).toHaveLength(41);
    expect(OLL_CASES).toHaveLength(57);
    expect(PLL_CASES).toHaveLength(21);

    expect(F2L_CASES.map((c) => c.number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 41 }, (_, i) => i + 1),
    );
    expect(new Set(F2L_CASES.map((c) => c.id)).size).toBe(41);

    const ollNums = OLL_CASES.map((c) => c.number).sort((a, b) => a - b);
    expect(ollNums).toEqual(Array.from({ length: 57 }, (_, i) => i + 1));

    expect(new Set(OLL_CASES.map((c) => c.id)).size).toBe(57);
    expect(new Set(PLL_CASES.map((c) => c.id)).size).toBe(21);
  });

  it('verifies all 41 F2L algorithms preserve Cross + other 3 slots, solve FR slot completely, and are 41 distinct F2L states', () => {
    const solved = createLearningSolvedCube();
    const seenPairs = new Map<string, string>();
    const failures: string[] = [];

    for (const f2l of F2L_CASES) {
      const algMoves = parseMoveSequence(f2l.mainAlg);
      expect(algMoves.length, `${f2l.code} should have moves`).toBeGreaterThan(0);

      const setupMoves = getInverseSetupMoves(f2l.mainAlg);
      const before = applyMoves(solved, setupMoves);

      try {
        assertOtherF2LIntact(before, solved);
      } catch (err) {
        failures.push(`${f2l.code} broke other F2L on setup: ${(err as Error).message}`);
        continue;
      }

      const pairSig = f2lFRPairSignature(before);
      const solvedPairSig = f2lFRPairSignature(solved);
      if (pairSig === solvedPairSig) {
        failures.push(`${f2l.code} did not disturb FR slot`);
        continue;
      }

      if (seenPairs.has(pairSig)) {
        failures.push(`${f2l.code} duplicates ${seenPairs.get(pairSig)} (${pairSig})`);
      } else {
        seenPairs.set(pairSig, f2l.code);
      }

      const after = applyMoves(before, algMoves);
      assertF2LIntact(after, solved);

      const diag = computeF2lDiagram(f2l.mainAlg);
      expect(diag.u).toHaveLength(9);
      expect(diag.f).toHaveLength(9);
      expect(diag.r).toHaveLength(9);
    }

    expect(failures).toEqual([]);
  });

  it('verifies all 57 OLL algorithms preserve F2L, orient U completely, and are 57 distinct OLL patterns', () => {
    const solved = createLearningSolvedCube();
    const seenPatterns = new Map<string, string>();

    for (const oll of OLL_CASES) {
      const algMoves = parseMoveSequence(oll.mainAlg);
      expect(algMoves.length, `${oll.code} should have moves`).toBeGreaterThan(0);

      const setupMoves = getInverseSetupMoves(oll.mainAlg);
      const before = applyMoves(solved, setupMoves);

      // 1. Setup preserves F2L
      assertF2LIntact(before, solved);

      // 2. Setup actually creates an unsolved U layer
      const uYellowCount = before.slice(0, 9).filter((c) => c === 'Y').length;
      expect(uYellowCount, `${oll.code} should have unoriented stickers on U`).toBeLessThan(9);

      // 3. Running mainAlg orients ALL 9 U stickers to Yellow and keeps F2L intact
      const after = applyMoves(before, algMoves);
      assertF2LIntact(after, solved);
      expect(after.slice(0, 9), `${oll.code} failed to orient U`).toEqual(Array(9).fill('Y'));

      // 4. Distinctness check (AUF invariant)
      const sig = canonicalOllSignature(before);
      const existing = seenPatterns.get(sig);
      expect(existing, `${oll.code} duplicates ${existing}`).toBeUndefined();
      seenPatterns.set(sig, oll.code);

      // 5. Diagram helper matches
      const diag = computeOllDiagram(oll.mainAlg);
      expect(diag.uMask.filter(Boolean).length).toBe(uYellowCount);
    }
  });

  it('verifies all 21 PLL algorithms preserve F2L+U, solve cube completely, and are 21 distinct PLL permutations', () => {
    const solved = createLearningSolvedCube();
    const seenPerms = new Map<string, string>();

    for (const pll of PLL_CASES) {
      const algMoves = parseMoveSequence(pll.mainAlg);
      expect(algMoves.length, `${pll.code} should have moves`).toBeGreaterThan(0);

      const setupMoves = getInverseSetupMoves(pll.mainAlg);
      const before = applyMoves(solved, setupMoves);

      // 1. Setup preserves F2L + U Yellow
      assertF2LIntact(before, solved);
      expect(before.slice(0, 9), `${pll.code} broke U orientation`).toEqual(Array(9).fill('Y'));
      expect(before, `${pll.code} setup is already solved`).not.toEqual(solved);

      // 2. Running mainAlg solves the entire cube back to solved
      const after = applyMoves(before, algMoves);
      expect(after, `${pll.code} failed to solve cube`).toEqual(solved);

      // 3. Distinctness check (AUF invariant)
      const sig = canonicalPllSignature(before);
      const existing = seenPerms.get(sig);
      expect(existing, `${pll.code} duplicates ${existing}`).toBeUndefined();
      seenPerms.set(sig, pll.code);

      // 4. Diagram helper generates valid swap arrows
      const diag = computePllDiagram(pll.mainAlg);
      expect(diag.arrows.length, `${pll.code} must have swap arrows`).toBeGreaterThan(0);
    }
  });
});
