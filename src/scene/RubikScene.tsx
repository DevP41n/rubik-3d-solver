import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ErrorBoundary } from '../components/ErrorBoundary';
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

function checkWebGL2Available(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export const RubikScene: React.FC = () => {
  const mode = useCubeStore((s) => s.mode);
  const language = useCubeStore((s) => s.language);
  const theme = useCubeStore((s) => s.theme);
  const setNetModalOpen = useCubeStore((s) => s.setNetModalOpen);
  const [webglStatus, setWebglStatus] = useState<'ok' | 'unsupported' | 'lost'>(() =>
    checkWebGL2Available() ? 'ok' : 'unsupported',
  );
  const [canvasKey, setCanvasKey] = useState(0);
  const contextCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      contextCleanupRef.current?.();
      contextCleanupRef.current = null;
    };
  }, []);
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
    (mode === 'solve' ||
      mode === 'guide' ||
      mode === 'timer' ||
      mode === 'ollpll' ||
      (mode === 'learn' && learnSubMode === 'demo')) &&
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

  const shadowTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.26)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      shadowTexture.dispose();
    };
  }, [shadowTexture]);

  const bgColor = theme === 'dark' ? '#0D1017' : '#E7EBF2';

  if (webglStatus !== 'ok') {
    const isEn = language === 'en';
    return (
      <div className="studio-stage relative w-full h-full min-h-[210px] sm:min-h-[340px] rounded-xl overflow-hidden border border-black/10 dark:border-white/10 flex flex-col items-center justify-center p-6 text-center gap-3">
        <p className="text-sm font-bold text-[#111113] dark:text-[#F5F5F7]">
          {webglStatus === 'lost'
            ? isEn
              ? '3D WebGL context was interrupted'
              : 'Ngữ cảnh đồ họa 3D (WebGL) tạm bị gián đoạn'
            : isEn
            ? '3D WebGL2 is unavailable on this browser'
            : 'Trình duyệt hiện không hỗ trợ hoặc đang tắt WebGL2 3D'}
        </p>
        <p className="text-xs text-[#575860] dark:text-[#9898A2] max-w-sm leading-relaxed">
          {isEn
            ? 'Enable Hardware Acceleration in browser settings, or continue using the 2D Net and all solver tools.'
            : 'Hãy bật Tăng tốc phần cứng (Hardware Acceleration) trong cài đặt trình duyệt, hoặc dùng Sơ đồ 2D để tô màu và giải Rubik bình thường.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (checkWebGL2Available()) {
                setWebglStatus('ok');
                setCanvasKey((k) => k + 1);
              }
            }}
            className="btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] text-white cursor-pointer"
          >
            {isEn ? 'Retry 3D View' : 'Thử tải lại 3D'}
          </button>
          <button
            type="button"
            onClick={() => setNetModalOpen(true)}
            className="btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/90 hover:bg-white border border-black/10 text-[#111113] dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/12 dark:text-white cursor-pointer"
          >
            {UI_TEXT[language].palette.openNet2D}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-stage relative w-full h-full min-h-[210px] sm:min-h-[340px] rounded-xl overflow-hidden border border-black/10 dark:border-white/10 transition-colors duration-150">
      <Canvas
        key={canvasKey}
        dpr={[1, 1.5]}
        camera={{ position: CAMERA_PRESETS.ISO, fov: 40, near: 0.1, far: 50 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          contextCleanupRef.current?.();
          const canvas = gl.domElement;
          const handleContextLost = (event: Event) => {
            event.preventDefault();
            setWebglStatus('lost');
          };
          const handleContextRestored = () => {
            setWebglStatus('ok');
          };
          canvas.addEventListener('webglcontextlost', handleContextLost, false);
          canvas.addEventListener('webglcontextrestored', handleContextRestored, false);
          contextCleanupRef.current = () => {
            canvas.removeEventListener('webglcontextlost', handleContextLost);
            canvas.removeEventListener('webglcontextrestored', handleContextRestored);
          };
        }}
      >
        <color attach="background" args={[bgColor]} />
        <ambientLight intensity={theme === 'dark' ? 0.65 : 0.78} />
        <directionalLight position={[6, 9, 7]} intensity={1.35} color="#fffcf7" />
        <directionalLight position={[-6, -4, -5]} intensity={0.55} color="#e4e4e7" />
        <directionalLight position={[0, -6, 5]} intensity={0.35} />
        <ErrorBoundary fallback={null}>
          <Environment frames={1} resolution={64}>
            <Lightformer form="rect" intensity={2.1} color="#ffffff" position={[0, 6, 3]} rotation={[Math.PI / 2.6, 0, 0]} scale={[8, 4, 1]} />
            <Lightformer form="rect" intensity={1.25} color="#f5f5f4" position={[-6, 2, -2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 3, 1]} />
            <Lightformer form="rect" intensity={0.95} color="#fafaf9" position={[6, -1, 4]} rotation={[0, -Math.PI / 2.3, 0]} scale={[5, 3, 1]} />
          </Environment>
        </ErrorBoundary>

        <PivotController />
        {arrowMove && <MoveArrow3D move={arrowMove} />}

        {/* Soft Studio Contact Shadow Disc under Cube */}
        <mesh position={[0, -2.02, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[5.2, 5.2]} />
          <meshBasicMaterial
            map={shadowTexture}
            transparent
            opacity={theme === 'dark' ? 0.58 : 0.24}
            depthWrite={false}
          />
        </mesh>

        <CameraRig />
      </Canvas>

      {/* Top Overlay Row: Orientation Badge (left) + Swipe-to-Turn & Fullscreen (right) */}
      <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 z-10">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white/95 dark:bg-[#141720]/95 border border-black/10 dark:border-white/12 shadow-sm text-[11px] sm:text-xs text-[#111113] dark:text-zinc-200 max-w-[calc(100%-8.5rem)] sm:max-w-none">
          <span className="hidden sm:inline font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
            {t.orientationTitle}
          </span>
          {mode === 'learn' || mode === 'ollpll' ? (
            <span className="flex items-center gap-1.5 flex-wrap font-medium">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 border border-yellow-600 shrink-0" />
                <span>
                  <span className="font-mono font-bold">U</span>
                  <span className="hidden sm:inline">: {t.yellow}</span>
                </span>
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">/</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 border border-green-700 shrink-0" />
                <span>
                  <span className="font-mono font-bold">F</span>
                  <span className="hidden sm:inline">: {t.green}</span>
                </span>
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">/</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-zinc-400 shrink-0" />
                <span>
                  <span className="font-mono font-bold">D</span>
                  <span className="hidden sm:inline">: {t.white}</span>
                </span>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 flex-wrap font-medium">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-zinc-400 shrink-0" />
                <span>
                  <span className="font-mono font-bold">U</span>
                  <span className="hidden sm:inline">: {t.white}</span>
                </span>
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">/</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 border border-green-700 shrink-0" />
                <span>
                  <span className="font-mono font-bold">F</span>
                  <span className="hidden sm:inline">: {t.green}</span>
                </span>
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">/</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-red-700 shrink-0" />
                <span>
                  <span className="font-mono font-bold">R</span>
                  <span className="hidden sm:inline">: {t.red}</span>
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
                className={`btn-tactile pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                  swipeToTurnEnabled
                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] border-transparent text-white shadow-sm'
                    : 'bg-white/95 border-black/10 text-[#111113] shadow-sm dark:bg-[#141720]/95 dark:border-white/12 dark:text-zinc-200'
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
              className={`btn-tactile pointer-events-auto inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                isCubeFullscreen
                  ? 'bg-[#007AFF] dark:bg-[#0A84FF] border-transparent text-white shadow-sm'
                  : 'bg-white/95 hover:bg-white border-black/10 text-[#111113] shadow-sm dark:bg-[#141720]/95 dark:hover:bg-[#1E222E] dark:border-white/12 dark:text-zinc-200'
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
          <div className="hidden sm:block px-2.5 py-1 rounded-lg bg-white/95 dark:bg-[#141720]/95 border border-black/10 dark:border-white/12 shadow-sm text-[11px] text-zinc-500 dark:text-zinc-400">
            {mode === 'paint' ? t.hintPaint : swipeToTurnEnabled ? t.hintSwipe : t.hintRotate}
            {isCubeFullscreen ? ` • ${t.fullscreenEscHint}` : ''}
          </div>
        </div>
      </div>

      {/* Bottom Dock: Optional Fullscreen Quick HUD + Quick Camera Snaps */}
      <div
        className={`pointer-events-none absolute bottom-2.5 inset-x-2.5 flex flex-col gap-2 z-10 ${
          isCubeFullscreen ? 'items-center' : 'items-center sm:items-start'
        }`}
      >
        {isCubeFullscreen && mode === 'paint' && (
          <div
            data-testid="fullscreen-paint-toolbar"
            className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#141720]/95 border border-black/10 dark:border-white/12 shadow-sm"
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
                  className={`btn-tactile relative w-[26px] h-[26px] sm:w-8 sm:h-8 rounded-full border-2 cursor-pointer shrink-0 flex items-center justify-center ${
                    isSelected
                      ? 'border-[#0066FF] ring-2 ring-[#0066FF]/40 scale-110'
                      : 'border-zinc-400/70 dark:border-black/40 hover:scale-105'
                  }`}
                  style={{ backgroundColor: meta.hex }}
                >
                  {counts[c] === 9 && (
                    <Check
                      className={`w-3.5 h-3.5 ${
                        c === 'W' || c === 'Y' ? 'text-zinc-900' : 'text-white'
                      }`}
                    />
                  )}
                </button>
              );
            })}

            <div className="w-px h-5 bg-zinc-200 dark:bg-zinc-800 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={() => setSelectedColor('X')}
              title={UI_TEXT[language].palette.eraser}
              aria-label={UI_TEXT[language].palette.eraser}
              className={`btn-tactile p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                selectedColor === 'X'
                  ? 'bg-[#0066FF]/10 border-[#0066FF] text-[#0066FF] dark:bg-blue-500/20 dark:border-blue-400 dark:text-blue-300'
                  : 'bg-zinc-100 border-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:border-zinc-700 dark:text-zinc-300'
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
              className="btn-tactile p-1.5 rounded-lg border bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 border-zinc-200 text-zinc-700 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <span
              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono font-bold border shrink-0 ${
                validation.valid
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300'
                  : 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
              }`}
            >
              {54 - counts.X}/54
            </span>
          </div>
        )}

        {isCubeFullscreen && mode !== 'paint' && solutionMoves.length > 0 && (
          <div
            data-testid="fullscreen-playback-toolbar"
            className="pointer-events-auto max-w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#141720]/95 border border-black/10 dark:border-white/12 shadow-sm"
          >
            <button
              type="button"
              onClick={() => jumpToStep(0)}
              disabled={playbackIndex === 0 && !activeAnimation}
              title={UI_TEXT[language].playback.toStart}
              aria-label={UI_TEXT[language].playback.toStart}
              className="btn-tactile p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={stepBackward}
              disabled={playbackIndex === 0 || !!activeAnimation}
              title={UI_TEXT[language].playback.prevStep}
              aria-label={UI_TEXT[language].playback.prevStep}
              className="btn-tactile p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="btn-tactile inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0066FF] hover:bg-[#1D74FF] text-white font-semibold font-mono text-xs cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span className="tabular-nums">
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
              aria-label={UI_TEXT[language].playback.nextStep}
              className="btn-tactile p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-0.5 sm:gap-1 p-1 rounded-lg bg-white/95 dark:bg-[#141720]/95 border border-black/10 dark:border-white/12 shadow-sm">
          {quickViews.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => requestCameraView(v.id === 'ISO' && (mode === 'learn' || mode === 'ollpll') ? 'LEARN_ISO' : v.id)}
              title={v.id === 'ISO' ? t.view3DTitle : t.viewFaceTitle(v.id)}
              className="btn-tactile px-2 py-1 text-[11px] sm:text-xs font-mono font-semibold rounded-md text-zinc-700 hover:text-zinc-950 hover:bg-zinc-200/75 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
