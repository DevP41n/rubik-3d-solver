import React, { useEffect, useMemo, useRef } from 'react';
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

export const MoveArrow3D: React.FC<MoveArrow3DProps> = ({ move }) => {
  const pulseRef = useRef<THREE.Group>(null);
  const { face, modifier } = parseMove(move);
  const frame = SLICE_FRAME[face];

  const isCCW = modifier === "'";
  const isDouble = modifier === '2';

  // High-contrast vivid colors with dark outline so arrows pop in both Light and Dark mode
  const colorHex = isDouble ? '#10b981' : isCCW ? '#f59e0b' : '#0ea5e9';
  const dirSymbol = isDouble ? '↻ 180°' : isCCW ? '↺' : '↻';

  const geometries = useMemo(() => {
    // 1. Main circular arrow floating cleanly in front of the face (z = +0.85 -> world 1.88)
    const mainStart = isCCW ? -Math.PI * 0.28 : Math.PI * 0.78;
    const mainSweep = isDouble ? -Math.PI * 1.45 : isCCW ? Math.PI * 1.08 : -Math.PI * 1.08;
    const mainArrow = buildArcArrow(0.86, mainStart, mainSweep, 0.082, 0.85, 36);

    // 2. Four perimeter belt arrows hugging the 4 outer edges of the slice (z = 0, radius = 1.94)
    // Ensures clear directional arrows are visible even when rotating back/left/bottom faces (B, L, D)!
    const beltSpan = isDouble ? 0.44 : 0.34;
    const edgeAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    const beltArrows = edgeAngles.map((centerAngle) => {
      const start = isCCW ? centerAngle - beltSpan : centerAngle + beltSpan;
      const sweep = isCCW ? beltSpan * 2 : -beltSpan * 2;
      return buildArcArrow(1.94, start, sweep, 0.068, 0, 16);
    });

    // 3. Slice highlight guide ring on the face plane (just outside cubie surface)
    const faceRing = new THREE.RingGeometry(1.36, 1.44, 48);

    // 4. Subtle square perimeter halo around the rotating 3x3 slice
    const sliceBox = new THREE.EdgesGeometry(new THREE.BoxGeometry(3.16, 3.16, 1.04));

    return { mainArrow, beltArrows, faceRing, sliceBox };
  }, [isCCW, isDouble]);

  useEffect(() => {
    return () => {
      geometries.mainArrow.tube.dispose();
      geometries.mainArrow.outlineTube.dispose();
      for (const b of geometries.beltArrows) {
        b.tube.dispose();
        b.outlineTube.dispose();
      }
      geometries.faceRing.dispose();
      geometries.sliceBox.dispose();
    };
  }, [geometries]);

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    const t = clock.getElapsedTime();
    const s = 1 + Math.sin(t * 4.5) * 0.025;
    pulseRef.current.scale.set(s, s, 1);
  });

  return (
    <group position={frame.pos} rotation={frame.rot}>
      {/* Slice bounding highlight */}
      <lineSegments geometry={geometries.sliceBox}>
        <lineBasicMaterial color={colorHex} transparent opacity={0.55} />
      </lineSegments>

      <group ref={pulseRef}>
        {/* Front Face Main Arrow + Black BackSide Outline */}
        <mesh geometry={geometries.mainArrow.outlineTube}>
          <meshBasicMaterial color="#020617" side={THREE.BackSide} />
        </mesh>
        <mesh geometry={geometries.mainArrow.tube}>
          <meshStandardMaterial
            color={colorHex}
            emissive={colorHex}
            emissiveIntensity={0.65}
            roughness={0.2}
          />
        </mesh>
        <mesh position={geometries.mainArrow.conePos} quaternion={geometries.mainArrow.coneQuat}>
          <coneGeometry args={[0.25, 0.46, 18]} />
          <meshBasicMaterial color="#020617" side={THREE.BackSide} />
        </mesh>
        <mesh position={geometries.mainArrow.conePos} quaternion={geometries.mainArrow.coneQuat}>
          <coneGeometry args={[0.21, 0.4, 18]} />
          <meshStandardMaterial
            color={colorHex}
            emissive={colorHex}
            emissiveIntensity={0.75}
            roughness={0.18}
          />
        </mesh>

        {/* Subtle circular halo on front face */}
        <mesh geometry={geometries.faceRing} position={[0, 0, 0.6]}>
          <meshBasicMaterial color={colorHex} transparent opacity={0.4} side={THREE.DoubleSide} />
        </mesh>

        {/* 4 Perimeter Belt Arrows around the slice edges */}
        {geometries.beltArrows.map((belt, idx) => (
          <group key={idx}>
            <mesh geometry={belt.outlineTube}>
              <meshBasicMaterial color="#020617" side={THREE.BackSide} />
            </mesh>
            <mesh geometry={belt.tube}>
              <meshStandardMaterial
                color={colorHex}
                emissive={colorHex}
                emissiveIntensity={0.65}
                roughness={0.2}
              />
            </mesh>
            <mesh position={belt.conePos} quaternion={belt.coneQuat}>
              <coneGeometry args={[0.21, 0.38, 16]} />
              <meshBasicMaterial color="#020617" side={THREE.BackSide} />
            </mesh>
            <mesh position={belt.conePos} quaternion={belt.coneQuat}>
              <coneGeometry args={[0.175, 0.33, 16]} />
              <meshStandardMaterial
                color={colorHex}
                emissive={colorHex}
                emissiveIntensity={0.75}
                roughness={0.18}
              />
            </mesh>
          </group>
        ))}

        {/* High-contrast Notation Pill */}
        <Html center position={[0, 0, 1.05]} style={{ pointerEvents: 'none' }}>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-black tracking-wide shadow-xl border-2 select-none whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              borderColor: colorHex,
              color: '#f8fafc',
              boxShadow: `0 0 16px ${colorHex}66`,
            }}
          >
            <span>{move}</span>
            <span style={{ color: colorHex }}>{dirSymbol}</span>
          </div>
        </Html>
      </group>
    </group>
  );
};
