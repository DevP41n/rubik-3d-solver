import * as THREE from 'three';
import { FACE_NORMALS, FaceName, Move, Vec3 } from '../core/cubeModel';

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalToFace(v: Vec3): FaceName | null {
  for (const f of ['U', 'R', 'F', 'D', 'L', 'B'] as const) {
    const n = FACE_NORMALS[f];
    if (n[0] === v[0] && n[1] === v[1] && n[2] === v[2]) return f;
  }
  return null;
}

/**
 * Given a clicked sticker on `clickedFace` of cubie at integer coords `cubiePos` in {-1, 0, 1}^3
 * and a 3D cardinal tangent swipe direction `swipeDir3D` perpendicular to the face normal,
 * resolves the exact Singmaster face move (e.g. R, R', U, U', ...), or null if ambiguous (middle slice).
 */
export function resolveMoveFrom3DSwipe(
  clickedFace: FaceName,
  cubiePos: Vec3,
  swipeDir3D: Vec3,
): Move | null {
  const faceNormal = FACE_NORMALS[clickedFace];
  const rotAxis = cross(faceNormal, swipeDir3D);

  const axisIdx = rotAxis[0] !== 0 ? 0 : rotAxis[1] !== 0 ? 1 : rotAxis[2] !== 0 ? 2 : -1;
  if (axisIdx === -1) return null;

  const sliceCoord = cubiePos[axisIdx];
  if (sliceCoord === 0) {
    // Middle-slice swipe has no outer-face Singmaster move
    return null;
  }

  const sliceNormal: Vec3 =
    axisIdx === 0
      ? [sliceCoord, 0, 0]
      : axisIdx === 1
      ? [0, sliceCoord, 0]
      : [0, 0, sliceCoord];

  const targetFace = normalToFace(sliceNormal);
  if (!targetFace) return null;

  // Right-hand +90 deg around rotAxis:
  // If dot(rotAxis, sliceNormal) === -1 -> -90 deg around sliceNormal = Clockwise (face)
  // If dot(rotAxis, sliceNormal) === +1 -> +90 deg around sliceNormal = Counter-Clockwise (face')
  const d = dot(rotAxis, sliceNormal);
  return d < 0 ? targetFace : (`${targetFace}'` as Move);
}

/**
 * Project the 4 cardinal tangent directions on `clickedFace` into screen pixel space
 * and resolve the swipe vector (dragDx, dragDy) into a Singmaster Move.
 */
export function resolveMoveFromScreenDrag(
  clickedFace: FaceName,
  cubiePos: Vec3,
  worldHit: THREE.Vector3,
  dragDx: number,
  dragDy: number,
  camera: THREE.Camera,
  viewportWidth: number,
  viewportHeight: number,
): Move | null {
  const dragLen = Math.hypot(dragDx, dragDy);
  if (dragLen < 1 || viewportWidth <= 0 || viewportHeight <= 0) return null;

  const n = FACE_NORMALS[clickedFace];
  const t1: Vec3 = n[0] !== 0 ? [0, 1, 0] : [1, 0, 0];
  const t2: Vec3 = n[2] !== 0 ? [0, 1, 0] : [0, 0, 1];
  const candidates: Vec3[] = [
    t1,
    [-t1[0], -t1[1], -t1[2]],
    t2,
    [-t2[0], -t2[1], -t2[2]],
  ];

  const originProj = worldHit.clone().project(camera);
  const ux = dragDx / dragLen;
  const uy = dragDy / dragLen;

  let bestDir: Vec3 | null = null;
  let bestScore = -Infinity;

  for (const dir of candidates) {
    const endWorld = new THREE.Vector3(
      worldHit.x + dir[0] * 0.5,
      worldHit.y + dir[1] * 0.5,
      worldHit.z + dir[2] * 0.5,
    );
    const endProj = endWorld.project(camera);
    const sx = ((endProj.x - originProj.x) * viewportWidth) / 2;
    const sy = -((endProj.y - originProj.y) * viewportHeight) / 2; // Screen Y goes downward
    const sLen = Math.hypot(sx, sy);
    if (sLen < 1e-4) continue;
    const score = (sx / sLen) * ux + (sy / sLen) * uy;
    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  if (!bestDir || bestScore < 0.45) return null;
  return resolveMoveFrom3DSwipe(clickedFace, cubiePos, bestDir);
}
