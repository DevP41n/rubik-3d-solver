import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useThree } from '@react-three/fiber';
import {
  COLOR_META,
  CubieDescriptor,
  FACE_NORMALS,
  FaceName,
  Move,
  StickerColor,
  Vec3,
  isCenterIndex,
} from '../core/cubeModel';
import { resolveMoveFromScreenDrag } from './swipeMove';

export const CUBIE_SPACING = 1.03;

function createRoundedRectShape(size: number, radius: number): THREE.Shape {
  const s = size / 2;
  const r = Math.min(radius, s * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);
  return shape;
}

// Shared geometries (allocated once)
const CUBIE_BODY_GEOMETRY = (() => {
  const shape = createRoundedRectShape(0.84, 0.09);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.84,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 6,
  });
  geo.center();
  return geo;
})();

const STICKER_GEOMETRY = (() => {
  const shape = createRoundedRectShape(0.76, 0.07);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return geo;
})();

const OUTLINE_RING_GEOMETRY = (() => {
  const outer = createRoundedRectShape(0.86, 0.09);
  const inner = createRoundedRectShape(0.78, 0.07);
  outer.holes.push(inner);
  const geo = new THREE.ShapeGeometry(outer);
  return geo;
})();

const CENTER_DOT_GEOMETRY = new THREE.CircleGeometry(0.08, 16);

const CUBIE_BODY_MATERIAL = new THREE.MeshStandardMaterial({
  color: '#0b0f18',
  roughness: 0.34,
  metalness: 0.14,
  envMapIntensity: 0.85,
});

// Shared material cache across all 54 stickers so moving cubies never trigger GPU shader churn
const STICKER_MATERIAL_CACHE = new Map<string, THREE.MeshStandardMaterial>();

function getSharedStickerMaterial(
  hex: string,
  roughness: number,
  metalness: number,
  emissiveHex: string,
  emissiveIntensity: number,
  envMapIntensity: number,
): THREE.MeshStandardMaterial {
  const key = `${hex}|${roughness}|${metalness}|${emissiveHex}|${emissiveIntensity}|${envMapIntensity}`;
  let mat = STICKER_MATERIAL_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness,
      metalness,
      emissive: emissiveHex,
      emissiveIntensity,
      envMapIntensity,
    });
    STICKER_MATERIAL_CACHE.set(key, mat);
  }
  return mat;
}

const FACE_TRANSFORMS: Record<
  FaceName,
  { pos: [number, number, number]; rot: [number, number, number] }
> = {
  U: { pos: [0, 0.486, 0], rot: [-Math.PI / 2, 0, 0] },
  D: { pos: [0, -0.486, 0], rot: [Math.PI / 2, 0, 0] },
  F: { pos: [0, 0, 0.486], rot: [0, 0, 0] },
  B: { pos: [0, 0, -0.486], rot: [0, Math.PI, 0] },
  R: { pos: [0.486, 0, 0], rot: [0, Math.PI / 2, 0] },
  L: { pos: [-0.486, 0, 0], rot: [0, -Math.PI / 2, 0] },
};

interface StickerMeshProps {
  face: FaceName;
  cubiePos: Vec3;
  faceletIndex: number;
  color: StickerColor;
  isPaintMode: boolean;
  swipeEnabled: boolean;
  isDimmed: boolean;
  isSelected: boolean;
  isError: boolean;
  isLockedCenter: boolean;
  onStickerTap: (index: number) => void;
  onSwipeMove: (move: Move) => void;
  onSwipeStateChange: (active: boolean) => void;
}

const StickerMesh: React.FC<StickerMeshProps> = React.memo(({
  face,
  cubiePos,
  faceletIndex,
  color,
  isPaintMode,
  swipeEnabled,
  isDimmed,
  isSelected,
  isError,
  isLockedCenter,
  onStickerTap,
  onSwipeMove,
  onSwipeStateChange,
}) => {
  const { camera, size } = useThree();
  const [hovered, setHovered] = useState(false);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const swipeCleanupRef = useRef<(() => void) | null>(null);
  const transform = FACE_TRANSFORMS[face];

  const stickerHex = isDimmed ? '#475569' : COLOR_META[color].hex;
  const canSwipe = !isPaintMode && swipeEnabled && !isCenterIndex(faceletIndex);

  useEffect(() => {
    return () => {
      swipeCleanupRef.current?.();
      swipeCleanupRef.current = null;
    };
  }, []);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (isPaintMode) {
      e.stopPropagation();
      pointerDownPos.current = { x: e.clientX, y: e.clientY };
      return;
    }

    if (!canSwipe) return;

    e.stopPropagation();
    swipeCleanupRef.current?.();

    const startX = e.clientX;
    const startY = e.clientY;
    const worldHit = e.point.clone();
    let settled = false;

    onSwipeStateChange(true);

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowEnd);
      window.removeEventListener('pointercancel', onWindowEnd);
      swipeCleanupRef.current = null;
      onSwipeStateChange(false);
    };

    const onWindowMove = (ev: PointerEvent) => {
      if (settled) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.hypot(dx, dy) < 14) return;

      const resolved = resolveMoveFromScreenDrag(
        face,
        cubiePos,
        worldHit,
        dx,
        dy,
        camera,
        size.width,
        size.height,
      );
      if (resolved) {
        settled = true;
        cleanup();
        onSwipeMove(resolved);
      }
    };

    const onWindowEnd = () => {
      if (!settled) {
        settled = true;
        cleanup();
      }
    };

    swipeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowEnd);
    window.addEventListener('pointercancel', onWindowEnd);
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!isPaintMode || !pointerDownPos.current) return;
    e.stopPropagation();
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    pointerDownPos.current = null;
    // Allow generous tap slop on touch screens while distinguishing from camera drag
    if (Math.hypot(dx, dy) < 10) {
      onStickerTap(faceletIndex);
    }
    setHovered(false);
  };

  const showSwipeHover = hovered && canSwipe;
  const showPaintHover = hovered && isPaintMode && !isLockedCenter;

  const isColoredError = isError && color !== 'X';

  const outlineColor = isSelected
    ? '#38bdf8'
    : isColoredError
    ? '#fb7185'
    : showPaintHover || showSwipeHover
    ? '#e2e8f0'
    : null;

  const stickerMaterial = useMemo(() => {
    const roughness = isDimmed ? 0.8 : color === 'X' ? 0.65 : 0.18;
    const metalness = isDimmed ? 0.04 : 0.06;
    const emissiveHex = isColoredError
      ? '#be123c'
      : isSelected && isPaintMode && color === 'X'
      ? '#0ea5e9'
      : showPaintHover || showSwipeHover
      ? '#ffffff'
      : '#000000';
    const emissiveIntensity = isColoredError
      ? 0.28
      : isSelected && isPaintMode && color === 'X'
      ? 0.24
      : showPaintHover || showSwipeHover
      ? 0.08
      : 0;
    const envMapIntensity = isDimmed ? 0.25 : 0.78;
    return getSharedStickerMaterial(
      stickerHex,
      roughness,
      metalness,
      emissiveHex,
      emissiveIntensity,
      envMapIntensity,
    );
  }, [stickerHex, isDimmed, color, isColoredError, isSelected, isPaintMode, showPaintHover, showSwipeHover]);

  return (
    <group position={transform.pos} rotation={transform.rot}>
      <mesh
        geometry={STICKER_GEOMETRY}
        material={stickerMaterial}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerOver={(e) => {
          if (e.pointerType === 'touch' || (!isPaintMode && !canSwipe)) return;
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      />

      {outlineColor && (
        <mesh geometry={OUTLINE_RING_GEOMETRY} position={[0, 0, 0.025]}>
          <meshBasicMaterial color={outlineColor} side={THREE.DoubleSide} />
        </mesh>
      )}

      {isPaintMode && isLockedCenter && isCenterIndex(faceletIndex) && (
        <mesh geometry={CENTER_DOT_GEOMETRY} position={[0, 0, 0.025]}>
          <meshBasicMaterial
            color={color === 'W' || color === 'Y' ? '#0f172a' : '#f8fafc'}
            transparent
            opacity={0.45}
          />
        </mesh>
      )}
    </group>
  );
});

export interface CubieProps {
  descriptor: CubieDescriptor;
  cubeState: StickerColor[];
  isPaintMode: boolean;
  swipeEnabled: boolean;
  focusMask: boolean[] | null;
  selectedStickerIndex: number | null;
  errorIndices: Set<number>;
  lockCenters: boolean;
  onStickerTap: (index: number) => void;
  onSwipeMove: (move: Move) => void;
  onSwipeStateChange: (active: boolean) => void;
}

export const Cubie: React.FC<CubieProps> = React.memo(
  ({
    descriptor,
    cubeState,
    isPaintMode,
    swipeEnabled,
    focusMask,
    selectedStickerIndex,
    errorIndices,
    lockCenters,
    onStickerTap,
    onSwipeMove,
    onSwipeStateChange,
  }) => {
    const worldPos = useMemo<[number, number, number]>(
      () => [
        descriptor.pos[0] * CUBIE_SPACING,
        descriptor.pos[1] * CUBIE_SPACING,
        descriptor.pos[2] * CUBIE_SPACING,
      ],
      [descriptor.pos],
    );

    const faceEntries = useMemo(
      () => Object.entries(descriptor.faces) as [FaceName, number][],
      [descriptor.faces],
    );

    // Unused normal import check guard
    void FACE_NORMALS;

    return (
      <group position={worldPos}>
        <mesh geometry={CUBIE_BODY_GEOMETRY} material={CUBIE_BODY_MATERIAL} />
        {faceEntries.map(([face, faceletIndex]) => (
          <StickerMesh
            key={face}
            face={face}
            cubiePos={descriptor.pos}
            faceletIndex={faceletIndex}
            color={cubeState[faceletIndex]}
            isPaintMode={isPaintMode}
            swipeEnabled={swipeEnabled}
            isDimmed={focusMask ? !focusMask[faceletIndex] : false}
            isSelected={selectedStickerIndex === faceletIndex}
            isError={errorIndices.has(faceletIndex)}
            isLockedCenter={lockCenters && isCenterIndex(faceletIndex)}
            onStickerTap={onStickerTap}
            onSwipeMove={onSwipeMove}
            onSwipeStateChange={onSwipeStateChange}
          />
        ))}
      </group>
    );
  },
  (prev, next) => {
    if (
      prev.descriptor !== next.descriptor ||
      prev.isPaintMode !== next.isPaintMode ||
      prev.swipeEnabled !== next.swipeEnabled ||
      prev.selectedStickerIndex !== next.selectedStickerIndex ||
      prev.errorIndices !== next.errorIndices ||
      prev.focusMask !== next.focusMask ||
      prev.lockCenters !== next.lockCenters
    ) {
      return false;
    }
    const faces = Object.values(prev.descriptor.faces) as number[];
    for (let i = 0; i < faces.length; i++) {
      const idx = faces[i];
      if (prev.cubeState[idx] !== next.cubeState[idx]) {
        return false;
      }
    }
    return true;
  },
);

Cubie.displayName = 'Cubie';
