import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CUBIES, FACE_NORMALS, parseMove } from '../core/cubeModel';
import { getLearningFocusMask } from '../core/learningLessons';
import { useCubeStore } from '../store/useCubeStore';
import { Cubie } from './Cubie';

function computeTurnEase(t: number, continuous: boolean): number {
  const sine = 0.5 - 0.5 * Math.cos(Math.PI * t);
  // Keep non-zero velocity across move boundaries during playback and avoid dead-zone hang at slow speeds (e.g. x0.1)
  return continuous ? 0.72 * t + 0.28 * sine : 0.45 * t + 0.55 * sine;
}

export const PivotController: React.FC = () => {
  const cubeState = useCubeStore((s) => s.cubeState);
  const mode = useCubeStore((s) => s.mode);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);
  const playbackSpeed = useCubeStore((s) => s.playbackSpeed);
  const selectedStickerIndex = useCubeStore((s) => s.selectedStickerIndex);
  const validation = useCubeStore((s) => s.validation);
  const lockCenters = useCubeStore((s) => s.lockCenters);
  const focusMode = useCubeStore((s) => s.focusMode);
  const activeLearningTrack = useCubeStore((s) => s.activeLearningTrack);
  const activeLessonStep = useCubeStore((s) => s.activeLessonStep);
  const swipeToTurnEnabled = useCubeStore((s) => s.swipeToTurnEnabled);
  const paintSticker = useCubeStore((s) => s.paintSticker);
  const enqueueManualMove = useCubeStore((s) => s.enqueueManualMove);
  const setIsSwipingCube = useCubeStore((s) => s.setIsSwipingCube);
  const completeActiveAnimation = useCubeStore((s) => s.completeActiveAnimation);

  const wrapperRefs = useRef<(THREE.Group | null)[]>([]);
  const animElapsedRef = useRef(0);
  const carryRef = useRef(0);
  const prevDurationRef = useRef<number | null>(null);
  const prevAnimIdRef = useRef<number | null>(null);
  const finishedAnimIdRef = useRef<number | null>(null);

  const isPaintMode = mode === 'paint';

  const errorIndices = useMemo(() => {
    if (isPaintMode || mode === 'solve') {
      return new Set<number>(validation.highlightedIndices);
    }
    return new Set<number>();
  }, [isPaintMode, mode, validation.highlightedIndices]);

  const focusMask = useMemo(() => {
    if (mode === 'learn' && focusMode) {
      return getLearningFocusMask(activeLessonStep, cubeState, activeLearningTrack);
    }
    return null;
  }, [mode, focusMode, activeLessonStep, activeLearningTrack, cubeState]);

  const animConfig = useMemo(() => {
    if (!activeAnimation) return null;
    const { face, modifier } = parseMove(activeAnimation.move);
    const normal = FACE_NORMALS[face];
    const axis: 'x' | 'y' | 'z' =
      normal[0] !== 0 ? 'x' : normal[1] !== 0 ? 'y' : 'z';
    const sign = normal[0] + normal[1] + normal[2]; // +1 or -1
    const baseAngle =
      modifier === '2' ? -sign * Math.PI : modifier === "'" ? sign * (Math.PI / 2) : -sign * (Math.PI / 2);

    const baseDurationSec = (modifier === '2' ? 0.36 : 0.27) / playbackSpeed;
    const [nx, ny, nz] = normal;
    const movingIndices: number[] = [];
    for (let i = 0; i < CUBIES.length; i++) {
      const p = CUBIES[i].pos;
      if (p[0] * nx + p[1] * ny + p[2] * nz === 1) {
        movingIndices.push(i);
      }
    }

    return {
      id: activeAnimation.id,
      axis,
      targetAngle: baseAngle,
      durationSec: baseDurationSec,
      movingIndices,
      continuous: isPlaying && activeAnimation.kind === 'playback-forward',
    };
  }, [activeAnimation, playbackSpeed, isPlaying]);

  // Reset rotations cleanly in-place without unmounting/remounting any Cubie nodes
  useLayoutEffect(() => {
    const wrappers = wrapperRefs.current;
    for (let i = 0; i < CUBIES.length; i++) {
      const grp = wrappers[i];
      if (grp) grp.rotation.set(0, 0, 0);
    }

    if (!animConfig) {
      animElapsedRef.current = 0;
      carryRef.current = 0;
      prevDurationRef.current = null;
      prevAnimIdRef.current = null;
      return;
    }

    if (prevAnimIdRef.current === animConfig.id && prevDurationRef.current) {
      // Mid-turn speed toggle: keep exact visual progress ratio seamlessly
      const ratio = Math.min(1, animElapsedRef.current / prevDurationRef.current);
      animElapsedRef.current = ratio * animConfig.durationSec;
    } else {
      animElapsedRef.current = carryRef.current;
      carryRef.current = 0;
    }

    prevAnimIdRef.current = animConfig.id;
    prevDurationRef.current = animConfig.durationSec;

    if (animElapsedRef.current > 0) {
      const progress = Math.min(animElapsedRef.current / animConfig.durationSec, 1);
      const angle = animConfig.targetAngle * computeTurnEase(progress, animConfig.continuous);
      for (const idx of animConfig.movingIndices) {
        const grp = wrappers[idx];
        if (grp) {
          grp.rotation[animConfig.axis] = angle;
        }
      }
    }
  }, [cubeState, animConfig]);

  useFrame((_, delta) => {
    if (!animConfig) return;
    if (finishedAnimIdRef.current === animConfig.id) return;

    animElapsedRef.current += Math.min(delta, 0.05);
    const rawProgress = Math.min(animElapsedRef.current / animConfig.durationSec, 1);
    const eased = computeTurnEase(rawProgress, animConfig.continuous);
    const angle = animConfig.targetAngle * eased;

    const wrappers = wrapperRefs.current;
    for (const idx of animConfig.movingIndices) {
      const grp = wrappers[idx];
      if (grp) {
        grp.rotation[animConfig.axis] = angle;
      }
    }

    if (rawProgress >= 1) {
      finishedAnimIdRef.current = animConfig.id;
      if (animConfig.continuous) {
        const overshoot = animElapsedRef.current - animConfig.durationSec;
        carryRef.current = Math.min(Math.max(0, overshoot), animConfig.durationSec * 0.25);
      } else {
        carryRef.current = 0;
      }
      completeActiveAnimation();
    }
  });

  const swipeEnabled = swipeToTurnEnabled && !isPaintMode && !animConfig;

  return (
    <group>
      {CUBIES.map((cubie, idx) => (
        <group
          key={cubie.id}
          ref={(el) => {
            wrapperRefs.current[idx] = el;
          }}
        >
          <Cubie
            descriptor={cubie}
            cubeState={cubeState}
            isPaintMode={isPaintMode}
            swipeEnabled={swipeEnabled}
            focusMask={focusMask}
            selectedStickerIndex={selectedStickerIndex}
            errorIndices={errorIndices}
            lockCenters={lockCenters}
            onStickerTap={paintSticker}
            onSwipeMove={enqueueManualMove}
            onSwipeStateChange={setIsSwipingCube}
          />
        </group>
      ))}
    </group>
  );
};
