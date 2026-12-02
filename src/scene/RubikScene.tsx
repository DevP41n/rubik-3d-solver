import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { FaceName, Move } from '../core/cubeModel';
import { UI_TEXT } from '../i18n/translations';
import { useCubeStore } from '../store/useCubeStore';
import { MoveArrow3D } from './MoveArrow3D';
import { PivotController } from './PivotController';
import { Hand, RotateCcw } from 'lucide-react';

const CAMERA_PRESETS: Record<FaceName | 'ISO' | 'LEARN_ISO', [number, number, number]> = {
  ISO: [4.2, 3.6, 4.9],
  LEARN_ISO: [4.1, 3.8, 4.8],
  U: [0.01, 6.8, 0.6],
  D: [0.01, -6.8, 0.6],
  F: [0, 0.4, 6.8],
  B: [0, 0.4, -6.8],
  R: [6.8, 0.4, 0],
  L: [-6.8, 0.4, 0],
};

const CameraRig: React.FC = () => {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const cameraRequest = useCubeStore((s) => s.cameraRequest);
  const isSwipingCube = useCubeStore((s) => s.isSwipingCube);
  const targetVecRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const nextFov = size.height < 290 ? 46 : 40;
    if (camera.fov !== nextFov) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.height]);

  useEffect(() => {
    if (!cameraRequest) return;
    const coords = CAMERA_PRESETS[cameraRequest.target];
    targetVecRef.current = new THREE.Vector3(...coords);
  }, [cameraRequest]);

  useFrame((_, delta) => {
    if (!targetVecRef.current) return;
    const speed = Math.min(delta * 7, 1);
    camera.position.lerp(targetVecRef.current, speed);
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();
    if (camera.position.distanceTo(targetVecRef.current) < 0.04) {
      camera.position.copy(targetVecRef.current);
      targetVecRef.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isSwipingCube}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.85}
      minDistance={4.3}
      maxDistance={10.5}
      onStart={() => {
        targetVecRef.current = null;
      }}
    />
  );
};

export const RubikScene: React.FC = () => {
  const mode = useCubeStore((s) => s.mode);
  const language = useCubeStore((s) => s.language);
  const theme = useCubeStore((s) => s.theme);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);
  const solutionMoves = useCubeStore((s) => s.solutionMoves);
  const playbackIndex = useCubeStore((s) => s.playbackIndex);
  const learnSubMode = useCubeStore((s) => s.learnSubMode);
  const practiceHintMove = useCubeStore((s) => s.practiceHintMove);
  const guidePreviewMove = useCubeStore((s) => s.guidePreviewMove);
  const swipeToTurnEnabled = useCubeStore((s) => s.swipeToTurnEnabled);
  const toggleSwipeToTurn = useCubeStore((s) => s.toggleSwipeToTurn);
  const requestCameraView = useCubeStore((s) => s.requestCameraView);

  const t = UI_TEXT[language].scene;

  let arrowMove: Move | null = null;
  if (activeAnimation) {
    arrowMove = activeAnimation.move;
  } else if (
    (mode === 'solve' || mode === 'guide' || mode === 'timer' || (mode === 'learn' && learnSubMode === 'demo')) &&
    solutionMoves.length > 0 &&
    playbackIndex < solutionMoves.length
  ) {
    arrowMove = solutionMoves[playbackIndex];
  } else if (mode === 'learn' && learnSubMode === 'practice' && practiceHintMove) {
    arrowMove = practiceHintMove;
  } else if (mode === 'guide' && guidePreviewMove) {
    arrowMove = guidePreviewMove;
  }

  const quickViews: { id: FaceName | 'ISO'; label: string }[] = [
    { id: 'ISO', label: t.view3D },
    { id: 'U', label: 'U' },
    { id: 'F', label: 'F' },
    { id: 'R', label: 'R' },
    { id: 'L', label: 'L' },
    { id: 'B', label: 'B' },
    { id: 'D', label: 'D' },
  ];

  const bgColor = theme === 'dark' ? '#090d16' : '#e6edf6';

  return (
    <div className="relative w-full h-full min-h-[210px] sm:min-h-[340px] rounded-2xl overflow-hidden bg-gradient-to-b from-slate-200 via-slate-100 to-slate-200 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950 border border-slate-300/80 dark:border-slate-800/90 shadow-xl dark:shadow-2xl transition-colors duration-200">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: CAMERA_PRESETS.ISO, fov: 40, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[bgColor]} />
        <ambientLight intensity={theme === 'dark' ? 0.95 : 1.05} />
        <directionalLight position={[6, 8, 7]} intensity={1.35} />
        <directionalLight position={[-6, -5, -4]} intensity={0.55} color="#cbd5e1" />
        <directionalLight position={[0, -6, 5]} intensity={0.35} />

        <PivotController />
        {arrowMove && <MoveArrow3D move={arrowMove} />}
        <CameraRig />
      </Canvas>

      {/* Top Overlay Row: Orientation Badge (left) + Swipe-to-Turn Toggle (right) */}
      <div className="pointer-events-none absolute top-2 sm:top-2.5 inset-x-2 sm:inset-x-2.5 flex items-start justify-between gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md border border-slate-300/80 dark:border-slate-700/70 text-[11px] sm:text-xs text-slate-800 dark:text-slate-200 shadow-lg max-w-[calc(100%-8.5rem)] sm:max-w-none">
          <span className="hidden sm:inline font-semibold text-sky-600 dark:text-sky-400 shrink-0">
            {t.orientationTitle}
          </span>
          {mode === 'learn' ? (
            <span className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 border border-yellow-600 shrink-0" />
                <span>
                  U<span className="hidden sm:inline">: {t.yellow}</span>
                </span>
              </span>
              <span className="text-slate-400 dark:text-slate-500">•</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 border border-green-700 shrink-0" />
                <span>
                  F<span className="hidden sm:inline">: {t.green}</span>
                </span>
              </span>
              <span className="text-slate-400 dark:text-slate-500">•</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-400 shrink-0" />
                <span>
                  D<span className="hidden sm:inline">: {t.white}</span>
                </span>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-400 shrink-0" />
                <span>
                  U<span className="hidden sm:inline">: {t.white}</span>
                </span>
              </span>
              <span className="text-slate-400 dark:text-slate-500">•</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 border border-green-700 shrink-0" />
                <span>
                  F<span className="hidden sm:inline">: {t.green}</span>
                </span>
              </span>
              <span className="text-slate-400 dark:text-slate-500">•</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-red-700 shrink-0" />
                <span>
                  R<span className="hidden sm:inline">: {t.red}</span>
                </span>
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {mode !== 'paint' && (
            <button
              type="button"
              onClick={toggleSwipeToTurn}
              data-testid="swipe-toggle-btn"
              className={`pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] font-semibold backdrop-blur-md border shadow-lg transition cursor-pointer whitespace-nowrap ${
                swipeToTurnEnabled
                  ? 'bg-sky-500/90 border-sky-400 text-white dark:bg-sky-500/25 dark:border-sky-400/60 dark:text-sky-200'
                  : 'bg-white/90 border-slate-300/80 text-slate-600 dark:bg-slate-900/85 dark:border-slate-700/80 dark:text-slate-400'
              }`}
            >
              <Hand className="w-3.5 h-3.5 shrink-0" />
              <span>{swipeToTurnEnabled ? t.swipeTurnOn : t.swipeTurnOff}</span>
            </button>
          )}
          <div className="hidden sm:block px-2.5 py-1 rounded-lg bg-white/85 dark:bg-slate-900/70 backdrop-blur border border-slate-300/70 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            {mode === 'paint' ? t.hintPaint : swipeToTurnEnabled ? t.hintSwipe : t.hintRotate}
          </div>
        </div>
      </div>

      {/* Bottom Quick Camera Snaps */}
      <div className="pointer-events-none absolute bottom-2 sm:bottom-2.5 inset-x-2 sm:inset-x-2.5 flex justify-center sm:justify-start">
        <div className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md border border-slate-300/80 dark:border-slate-700/70 shadow-lg">
          {quickViews.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => requestCameraView(v.id === 'ISO' && mode === 'learn' ? 'LEARN_ISO' : v.id)}
              title={v.id === 'ISO' ? t.view3DTitle : t.viewFaceTitle(v.id)}
              className="px-2 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-lg text-slate-700 hover:text-slate-950 hover:bg-slate-200/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/80 transition cursor-pointer shrink-0"
            >
              {v.id === 'ISO' ? (
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" />
                  {v.label}
                </span>
              ) : (
                v.label
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
