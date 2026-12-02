import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CUBIES, FACE_NORMALS, parseMove } from '../core/cubeModel';
import { getLearningFocusMask } from '../core/learningLessons';
import { useCubeStore } from '../store/useCubeStore';
import { Cubie } from './Cubie';

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const PivotController: React.FC = () => {
  const cubeState = useCubeStore((s) => s.cubeState);
  const mode = useCubeStore((s) => s.mode);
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

  const pivotRef = useRef<THREE.Group>(null);
  const animElapsedRef = useRef(0);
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

    return {
      id: activeAnimation.id,
      normal,
      axis,
      targetAngle: baseAngle,
      durationSec: baseDurationSec,
    };
  }, [activeAnimation, playbackSpeed]);

  // Reset pivot transform synchronously when React commits the new cubeState / next animation
  useLayoutEffect(() => {
    if (pivotRef.current) {
      pivotRef.current.rotation.set(0, 0, 0);
    }
    animElapsedRef.current = 0;
  }, [cubeState, animConfig?.id]);

  useFrame((_, delta) => {
    if (!animConfig || !pivotRef.current) return;
    if (finishedAnimIdRef.current === animConfig.id) return;

    animElapsedRef.current += Math.min(delta, 0.05);
    const rawProgress = Math.min(animElapsedRef.current / animConfig.durationSec, 1);
    const eased = easeInOutCubic(rawProgress);
    const angle = animConfig.targetAngle * eased;

    pivotRef.current.rotation.set(
      animConfig.axis === 'x' ? angle : 0,
      animConfig.axis === 'y' ? angle : 0,
      animConfig.axis === 'z' ? angle : 0,
    );

    if (rawProgress >= 1) {
      finishedAnimIdRef.current = animConfig.id;
      pivotRef.current.rotation.set(
        animConfig.axis === 'x' ? animConfig.targetAngle : 0,
        animConfig.axis === 'y' ? animConfig.targetAngle : 0,
        animConfig.axis === 'z' ? animConfig.targetAngle : 0,
      );
      completeActiveAnimation();
    }
  });

  const { movingCubies, staticCubies } = useMemo(() => {
    if (!animConfig) {
      return { movingCubies: [], staticCubies: CUBIES };
    }
    const [nx, ny, nz] = animConfig.normal;
    const moving: typeof CUBIES[number][] = [];
    const stat: typeof CUBIES[number][] = [];
    for (const c of CUBIES) {
      const d = c.pos[0] * nx + c.pos[1] * ny + c.pos[2] * nz;
      if (d === 1) moving.push(c);
      else stat.push(c);
    }
    return { movingCubies: moving, staticCubies: stat };
  }, [animConfig]);

  const swipeEnabled = swipeToTurnEnabled && !isPaintMode && !animConfig;

  return (
    <group>
      <group>
        {staticCubies.map((cubie) => (
          <Cubie
            key={cubie.id}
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
        ))}
      </group>

      <group ref={pivotRef}>
        {movingCubies.map((cubie) => (
          <Cubie
            key={cubie.id}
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
        ))}
      </group>
    </group>
  );
};
