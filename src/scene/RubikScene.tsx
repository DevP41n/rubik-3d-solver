import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  COLOR_META,
  FaceName,
  Move,
  SOLID_COLORS,
  getColorCounts,
} from '../core/cubeModel';
import { UI_TEXT } from '../i18n/translations';
import { useCubeStore } from '../store/useCubeStore';
import { MoveArrow3D } from './MoveArrow3D';
import { PivotController } from './PivotController';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Hand,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Undo2,
} from 'lucide-react';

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
    const aspect = size.width / Math.max(1, size.height);
    let nextFov = size.height < 290 ? 46 : 40;
    if (aspect < 1) {
      const minHalfTanH = 0.45;
      const neededVfov = (2 * Math.atan(minHalfTanH / Math.max(0.35, aspect)) * 180) / Math.PI;
      nextFov = Math.min(78, Math.max(nextFov, neededVfov));
    }
    if (Math.abs(camera.fov - nextFov) > 0.2) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);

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
  const isCubeFullscreen = useCubeStore((s) => s.isCubeFullscreen);
  const toggleCubeFullscreen = useCubeStore((s) => s.toggleCubeFullscreen);
  const selectedColor = useCubeStore((s) => s.selectedColor);
  const setSelectedColor = useCubeStore((s) => s.setSelectedColor);
  const cubeState = useCubeStore((s) => s.cubeState);
  const validation = useCubeStore((s) => s.validation);
  const paintHistory = useCubeStore((s) => s.paintHistory);
  const undoPaint = useCubeStore((s) => s.undoPaint);
  const isPlaying = useCubeStore((s) => s.isPlaying);
  const togglePlay = useCubeStore((s) => s.togglePlay);
  const stepForward = useCubeStore((s) => s.stepForward);
  const stepBackward = useCubeStore((s) => s.stepBackward);
  const jumpToStep = useCubeStore((s) => s.jumpToStep);

  const t = UI_TEXT[language].scene;
  const counts = getColorCounts(cubeState);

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
          <div className="flex items-center gap-1.5">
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

            <button
              type="button"
              onClick={toggleCubeFullscreen}
              data-testid="cube-fullscreen-btn"
              title={isCubeFullscreen ? t.exitFullscreenTitle : t.fullscreenTitle}
              aria-label={isCubeFullscreen ? t.exitFullscreenTitle : t.fullscreenTitle}
              className={`pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] font-semibold backdrop-blur-md border shadow-lg transition cursor-pointer whitespace-nowrap ${
                isCubeFullscreen
                  ? 'bg-sky-500 border-sky-400 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'bg-white/90 hover:bg-white border-slate-300/80 text-slate-700 dark:bg-slate-900/85 dark:hover:bg-slate-800 dark:border-slate-700/80 dark:text-slate-200'
              }`}
            >
              {isCubeFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.exitFullscreen}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                  <span className={mode === 'paint' ? 'inline' : 'hidden sm:inline'}>
                    {t.enterFullscreen}
                  </span>
                </>
              )}
            </button>
          </div>
          <div className="hidden sm:block px-2.5 py-1 rounded-lg bg-white/85 dark:bg-slate-900/70 backdrop-blur border border-slate-300/70 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            {mode === 'paint' ? t.hintPaint : swipeToTurnEnabled ? t.hintSwipe : t.hintRotate}
            {isCubeFullscreen ? ` • ${t.fullscreenEscHint}` : ''}
          </div>
        </div>
      </div>

      {/* Bottom Dock: Optional Fullscreen Quick HUD + Quick Camera Snaps */}
      <div
        className={`pointer-events-none absolute bottom-2 sm:bottom-2.5 inset-x-2 sm:inset-x-2.5 flex flex-col gap-2 ${
          isCubeFullscreen ? 'items-center' : 'items-center sm:items-start'
        }`}
      >
        {isCubeFullscreen && mode === 'paint' && (
          <div
            data-testid="fullscreen-paint-toolbar"
            className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-2xl bg-white/92 dark:bg-slate-900/90 backdrop-blur-md border border-slate-300/80 dark:border-slate-700/80 shadow-xl"
          >
            {SOLID_COLORS.map((c) => {
              const meta = COLOR_META[c];
              const isSelected = selectedColor === c;
              const label = language === 'en' ? meta.nameEn : meta.nameVi;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  title={`${label} (${counts[c]}/9)`}
                  aria-label={`${label} (${counts[c]}/9)`}
                  className={`relative w-[26px] h-[26px] sm:w-8 sm:h-8 rounded-full border-2 transition cursor-pointer shrink-0 flex items-center justify-center ${
                    isSelected
                      ? 'border-sky-500 ring-2 ring-sky-400/50 scale-110'
                      : 'border-slate-400/70 dark:border-black/40 hover:scale-105'
                  }`}
                  style={{ backgroundColor: meta.hex }}
                >
                  {counts[c] === 9 && (
                    <Check
                      className={`w-3.5 h-3.5 ${
                        c === 'W' || c === 'Y' ? 'text-slate-900' : 'text-white'
                      }`}
                    />
                  )}
                </button>
              );
            })}

            <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setSelectedColor('X')}
              title={UI_TEXT[language].palette.eraser}
              aria-label={UI_TEXT[language].palette.eraser}
              className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
                selectedColor === 'X'
                  ? 'bg-sky-50 border-sky-500 text-sky-700 dark:bg-sky-500/20 dark:border-sky-400 dark:text-sky-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Eraser className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={undoPaint}
              disabled={paintHistory.length === 0}
              title={UI_TEXT[language].palette.undo}
              aria-label={UI_TEXT[language].palette.undo}
              className="p-1.5 rounded-xl border bg-slate-100 hover:bg-slate-200 disabled:opacity-40 border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-200 transition cursor-pointer shrink-0"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <span
              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border shrink-0 ${
                validation.valid
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-300'
                  : 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-500/20 dark:border-amber-500/40 dark:text-amber-300'
              }`}
            >
              {54 - counts.X}/54
            </span>
          </div>
        )}

        {isCubeFullscreen && mode !== 'paint' && solutionMoves.length > 0 && (
          <div
            data-testid="fullscreen-playback-toolbar"
            className="pointer-events-auto max-w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/92 dark:bg-slate-900/90 backdrop-blur-md border border-slate-300/80 dark:border-slate-700/80 shadow-xl"
          >
            <button
              type="button"
              onClick={() => jumpToStep(0)}
              disabled={playbackIndex === 0 && !activeAnimation}
              title={UI_TEXT[language].playback.toStart}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stepBackward}
              disabled={playbackIndex === 0 || !!activeAnimation}
              title={UI_TEXT[language].playback.prevStep}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white dark:text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>
                {playbackIndex < solutionMoves.length
                  ? `${solutionMoves[playbackIndex]} (${playbackIndex + 1}/${solutionMoves.length})`
                  : `${playbackIndex}/${solutionMoves.length}`}
              </span>
            </button>
            <button
              type="button"
              onClick={stepForward}
              disabled={playbackIndex >= solutionMoves.length || !!activeAnimation}
              title={UI_TEXT[language].playback.nextStep}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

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
