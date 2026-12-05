import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { FaceName, Move, parseMove } from '../core/cubeModel';

interface MoveArrow3DProps {
  move: Move;
}

/**
 * Center of the rotating slice (world distance 1.03 along face outward normal),
 * with local +Z aligned along the face's outward normal.
 */
const SLICE_FRAME: Record<
  FaceName,
  { pos: [number, number, number]; rot: [number, number, number] }
> = {
  F: { pos: [0, 0, 1.03], rot: [0, 0, 0] },
  B: { pos: [0, 0, -1.03], rot: [0, Math.PI, 0] },
  R: { pos: [1.03, 0, 0], rot: [0, Math.PI / 2, 0] },
  L: { pos: [-1.03, 0, 0], rot: [0, -Math.PI / 2, 0] },
  U: { pos: [0, 1.03, 0], rot: [-Math.PI / 2, 0, 0] },
  D: { pos: [0, -1.03, 0], rot: [Math.PI / 2, 0, 0] },
};

interface ArrowGeometrySet {
  tube: THREE.TubeGeometry;
  outlineTube: THREE.TubeGeometry;
  conePos: THREE.Vector3;
  coneQuat: THREE.Quaternion;
}

function buildArcArrow(
  radius: number,
  startAngle: number,
  sweep: number,
  tubeRadius: number,
  zOffset: number,
  segments = 32,
): ArrowGeometrySet {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (sweep * i) / segments;
    points.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, zOffset));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.TubeGeometry(curve, segments, tubeRadius, 12, false);
  const outlineTube = new THREE.TubeGeometry(curve, segments, tubeRadius + 0.032, 12, false);
  const conePos = curve.getPoint(1);
  const tangent = curve.getTangent(1).normalize();
  const coneQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);

  return { tube, outlineTube, conePos, coneQuat };
}

type ArrowKind = 'cw' | 'ccw' | 'double';

interface ArrowPreset {
  mainArrow: ArrowGeometrySet;
  beltArrows: ArrowGeometrySet[];
  colorHex: string;
  outlineMat: THREE.MeshBasicMaterial;
  tubeMat: THREE.MeshStandardMaterial;
  coneMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  lineMat: THREE.LineBasicMaterial;
}

const SHARED_FACE_RING = new THREE.RingGeometry(1.36, 1.44, 48);
const SHARED_SLICE_BOX = new THREE.EdgesGeometry(new THREE.BoxGeometry(3.16, 3.16, 1.04));
const SHARED_MAIN_CONE_OUTLINE = new THREE.ConeGeometry(0.25, 0.46, 18);
const SHARED_MAIN_CONE = new THREE.ConeGeometry(0.21, 0.4, 18);
const SHARED_BELT_CONE_OUTLINE = new THREE.ConeGeometry(0.21, 0.38, 16);
const SHARED_BELT_CONE = new THREE.ConeGeometry(0.175, 0.33, 16);
const SHARED_BLACK_OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: '#020617', side: THREE.BackSide });

function createPreset(kind: ArrowKind): ArrowPreset {
  const isCCW = kind === 'ccw';
  const isDouble = kind === 'double';
  const colorHex = isDouble ? '#10b981' : isCCW ? '#f59e0b' : '#0ea5e9';

  const mainStart = isCCW ? -Math.PI * 0.28 : Math.PI * 0.78;
  const mainSweep = isDouble ? -Math.PI * 1.45 : isCCW ? Math.PI * 1.08 : -Math.PI * 1.08;
  const mainArrow = buildArcArrow(0.86, mainStart, mainSweep, 0.082, 0.85, 36);

  const beltSpan = isDouble ? 0.44 : 0.34;
  const edgeAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  const beltArrows = edgeAngles.map((centerAngle) => {
    const start = isCCW ? centerAngle - beltSpan : centerAngle + beltSpan;
    const sweep = isCCW ? beltSpan * 2 : -beltSpan * 2;
    return buildArcArrow(1.94, start, sweep, 0.068, 0, 16);
  });

  return {
    mainArrow,
    beltArrows,
    colorHex,
    outlineMat: SHARED_BLACK_OUTLINE_MAT,
    tubeMat: new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    }),
    coneMat: new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.75,
      roughness: 0.18,
    }),
    ringMat: new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    }),
    lineMat: new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.55,
    }),
  };
}

const ARROW_PRESETS: Record<ArrowKind, ArrowPreset> = {
  cw: createPreset('cw'),
  ccw: createPreset('ccw'),
  double: createPreset('double'),
};

export const MoveArrow3D: React.FC<MoveArrow3DProps> = ({ move }) => {
  const pulseRef = useRef<THREE.Group>(null);
  const { face, modifier } = parseMove(move);
  const frame = SLICE_FRAME[face];

  const isCCW = modifier === "'";
  const isDouble = modifier === '2';
  const kind: ArrowKind = isDouble ? 'double' : isCCW ? 'ccw' : 'cw';
  const preset = ARROW_PRESETS[kind];
  const dirSymbol = isDouble ? '↻ 180°' : isCCW ? '↺' : '↻';

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    const t = clock.getElapsedTime();
    const s = 1 + Math.sin(t * 4.5) * 0.025;
    pulseRef.current.scale.set(s, s, 1);
  });

  return (
    <group position={frame.pos} rotation={frame.rot}>
      {/* Slice bounding highlight */}
      <lineSegments geometry={SHARED_SLICE_BOX} material={preset.lineMat} />

      <group ref={pulseRef}>
        {/* Front Face Main Arrow + Black BackSide Outline */}
        <mesh geometry={preset.mainArrow.outlineTube} material={preset.outlineMat} />
        <mesh geometry={preset.mainArrow.tube} material={preset.tubeMat} />
        <mesh
          geometry={SHARED_MAIN_CONE_OUTLINE}
          material={preset.outlineMat}
          position={preset.mainArrow.conePos}
          quaternion={preset.mainArrow.coneQuat}
        />
        <mesh
          geometry={SHARED_MAIN_CONE}
          material={preset.coneMat}
          position={preset.mainArrow.conePos}
          quaternion={preset.mainArrow.coneQuat}
        />

        {/* Subtle circular halo on front face */}
        <mesh geometry={SHARED_FACE_RING} material={preset.ringMat} position={[0, 0, 0.6]} />

        {/* 4 Perimeter Belt Arrows around the slice edges */}
        {preset.beltArrows.map((belt, idx) => (
          <group key={idx}>
            <mesh geometry={belt.outlineTube} material={preset.outlineMat} />
            <mesh geometry={belt.tube} material={preset.tubeMat} />
            <mesh
              geometry={SHARED_BELT_CONE_OUTLINE}
              material={preset.outlineMat}
              position={belt.conePos}
              quaternion={belt.coneQuat}
            />
            <mesh
              geometry={SHARED_BELT_CONE}
              material={preset.coneMat}
              position={belt.conePos}
              quaternion={belt.coneQuat}
            />
          </group>
        ))}
      </group>

      {/* High-contrast Notation Pill kept outside scaled pulse group */}
      <Html center position={[0, 0, 1.05]} style={{ pointerEvents: 'none' }}>
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-black tracking-wide shadow-xl border-2 select-none whitespace-nowrap"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.94)',
            borderColor: preset.colorHex,
            color: '#f8fafc',
            boxShadow: `0 0 16px ${preset.colorHex}66`,
          }}
        >
          <span>{move}</span>
          <span style={{ color: preset.colorHex }}>{dirSymbol}</span>
        </div>
      </Html>
    </group>
  );
};
