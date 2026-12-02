import { FaceName, Move, MoveModifier, OPPOSITE_FACE, parseMove } from './cubeModel';

const AXIS_GROUP: Record<FaceName, 0 | 1 | 2> = {
  U: 0,
  D: 0,
  R: 1,
  L: 1,
  F: 2,
  B: 2,
};

const CANONICAL_PAIR_ORDER: Record<0 | 1 | 2, [FaceName, FaceName]> = {
  0: ['U', 'D'],
  1: ['R', 'L'],
  2: ['F', 'B'],
};

function turnsToModifier(turnsMod4: number): MoveModifier | null {
  const m = ((turnsMod4 % 4) + 4) % 4;
  if (m === 0) return null;
  if (m === 1) return '';
  if (m === 2) return '2';
  return "'";
}

/**
 * Optimize a sequence of moves by merging adjacent same-face turns
 * AND merging commuting opposite-face turns (e.g. R L R' -> L, U D U2 -> U' D).
 */
export function optimizeMoves(moves: readonly Move[]): Move[] {
  if (moves.length === 0) return [];

  let current = moves.slice();
  let changed = true;

  while (changed) {
    changed = false;
    const next: Move[] = [];
    let i = 0;

    while (i < current.length) {
      const first = parseMove(current[i]);
      const axis = AXIS_GROUP[first.face];
      const [primaryFace, secondaryFace] = CANONICAL_PAIR_ORDER[axis];

      let primaryTurns = 0;
      let secondaryTurns = 0;
      let runLen = 0;

      while (i + runLen < current.length) {
        const m = parseMove(current[i + runLen]);
        if (AXIS_GROUP[m.face] !== axis) break;
        if (m.face === primaryFace) {
          primaryTurns = (primaryTurns + m.quarterTurns) % 4;
        } else {
          secondaryTurns = (secondaryTurns + m.quarterTurns) % 4;
        }
        runLen++;
      }

      const pMod = turnsToModifier(primaryTurns);
      const sMod = turnsToModifier(secondaryTurns);
      const emitted: Move[] = [];
      if (pMod !== null) emitted.push(`${primaryFace}${pMod}` as Move);
      if (sMod !== null) emitted.push(`${secondaryFace}${sMod}` as Move);

      if (runLen > 1) {
        // Check if run actually simplified or reordered into fewer/cleaner moves
        if (emitted.length < runLen) {
          changed = true;
        } else if (
          emitted.length === runLen &&
          runLen === 2 &&
          current[i] !== emitted[0] &&
          OPPOSITE_FACE[first.face] !== undefined
        ) {
          // Canonical order (U before D, R before L, F before B)
          changed = true;
        }
      }

      next.push(...emitted);
      i += runLen;
    }

    current = next;
  }

  return current;
}
