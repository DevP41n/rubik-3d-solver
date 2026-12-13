import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CENTER_INDICES,
  COLOR_META,
  DEFAULT_FACE_COLOR,
  FACE_ORDER,
  FaceName,
  SOLID_COLORS,
  SolidColor,
  getColorCounts,
  isCenterIndex,
} from '../core/cubeModel';
import {
  RgbColor,
  ScannerCalibration,
  classifyStickerRgb,
  computeMajorityColors,
  detectCubeGridInBuffer,
  isNeutralWhiteSample,
  sample3x3GridFromBuffer,
} from '../core/colorScanner';
import { UI_TEXT } from '../i18n/translations';
import { useCubeStore } from '../store/useCubeStore';
import {
  Camera,
  CameraOff,
  Check,
  FlipHorizontal2,
  Maximize2,
  Pipette,
  RefreshCw,
  RotateCcw,
  Scan,
  SwitchCamera,
  Upload,
  X,
  Zap,
} from 'lucide-react';

const SCAN_FACE_ORDER: readonly FaceName[] = ['U', 'F', 'R', 'B', 'L', 'D'];

export const FACE_NEIGHBORS: Record<
  FaceName,
  { top: FaceName; bottom: FaceName; left: FaceName; right: FaceName }
> = {
  U: { top: 'B', bottom: 'F', left: 'L', right: 'R' },
  F: { top: 'U', bottom: 'D', left: 'L', right: 'R' },
  R: { top: 'U', bottom: 'D', left: 'F', right: 'B' },
  B: { top: 'U', bottom: 'D', left: 'R', right: 'L' },
  L: { top: 'U', bottom: 'D', left: 'B', right: 'F' },
  D: { top: 'F', bottom: 'B', left: 'L', right: 'R' },
};

const ROI_FRACTION = 0.68;
const LIVE_CANVAS_SIZE = 160;
const PHOTO_CANVAS_SIZE = 240;
const TICK_INTERVAL_MS = 45;
const STABILITY_FRAMES_REQUIRED = 6;
const TURN_COOLDOWN_MS = 1050;
const DEFAULT_TRACKED_BOX = { left: 16, top: 16, size: 68 };

type CameraStatus =
  | 'idle'
  | 'starting'
  | 'active'
  | 'denied'
  | 'busy'
  | 'insecure'
  | 'unavailable';

interface DraftScan {
  face: FaceName;
  previewUrl: string;
  rgbs: RgbColor[];
  colors: SolidColor[];
  isUpload?: boolean;
}

interface CameraScannerPanelProps {
  activeFace: FaceName;
  onSelectFace: (face: FaceName) => void;
  renderEdgeHintBadge: (dirLabel: string, neighborFace: FaceName) => React.ReactNode;
}

export const CameraScannerPanel: React.FC<CameraScannerPanelProps> = ({
  activeFace,
  onSelectFace,
  renderEdgeHintBadge,
}) => {
  const language = useCubeStore((s) => s.language);
  const cubeState = useCubeStore((s) => s.cubeState);
  const selectedColor = useCubeStore((s) => s.selectedColor);
  const lockCenters = useCubeStore((s) => s.lockCenters);
  const validation = useCubeStore((s) => s.validation);

  const setSelectedColor = useCubeStore((s) => s.setSelectedColor);
  const paintSticker = useCubeStore((s) => s.paintSticker);
  const applyScannedFace = useCubeStore((s) => s.applyScannedFace);

  const t = UI_TEXT[language].camera;
  const tp = UI_TEXT[language].palette;
  const counts = getColorCounts(cubeState);
  const errorSet = new Set(validation.highlightedIndices);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadedUrlRef = useRef<string | null>(null);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraErrorCode, setCameraErrorCode] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [autoCaptureEnabled, setAutoCaptureEnabled] = useState(false);
  const [autoTrackEnabled, setAutoTrackEnabled] = useState(false);
  const [isScannerFullscreen, setScannerFullscreen] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [restartToken, setRestartToken] = useState(0);
  const autoFocusedOnceRef = useRef(false);

  const [liveColors, setLiveColors] = useState<SolidColor[] | null>(null);
  const [liveRgbs, setLiveRgbs] = useState<RgbColor[] | null>(null);
  const [cubeLocked, setCubeLocked] = useState(false);
  const [stabilityPct, setStabilityPct] = useState(0);
  const [trackedBoxPct, setTrackedBoxPct] = useState(DEFAULT_TRACKED_BOX);
  const [captureFlashFace, setCaptureFlashFace] = useState<FaceName | null>(null);
  const [scannedFaces, setScannedFaces] = useState<Partial<Record<FaceName, RgbColor[]>>>({});
  const [calibration, setCalibration] = useState<ScannerCalibration>({});
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [draftScan, setDraftScan] = useState<DraftScan | null>(null);
  const [draftBrush, setDraftBrush] = useState<SolidColor | null>(null);

  uploadedUrlRef.current = uploadedPreviewUrl;

  useEffect(() => {
    return () => {
      if (uploadedUrlRef.current) {
        URL.revokeObjectURL(uploadedUrlRef.current);
      }
    };
  }, []);

  const calibrationRef = useRef<ScannerCalibration>(calibration);
  calibrationRef.current = calibration;

  const flipRef = useRef<boolean>(flipHorizontal);
  flipRef.current = flipHorizontal;

  const autoCaptureRef = useRef<boolean>(autoCaptureEnabled);
  autoCaptureRef.current = autoCaptureEnabled;

  const autoTrackRef = useRef<boolean>(autoTrackEnabled);
  autoTrackRef.current = autoTrackEnabled;

  const isScannerFullscreenRef = useRef<boolean>(isScannerFullscreen);
  isScannerFullscreenRef.current = isScannerFullscreen;

  const draftScanRef = useRef<DraftScan | null>(draftScan);
  draftScanRef.current = draftScan;

  const scannedFacesRef = useRef(scannedFaces);
  scannedFacesRef.current = scannedFaces;

  const activeFaceRef = useRef<FaceName>(activeFace);
  activeFaceRef.current = activeFace;

  const lockCentersRef = useRef<boolean>(lockCenters);
  lockCentersRef.current = lockCenters;

  const onSelectFaceRef = useRef(onSelectFace);
  onSelectFaceRef.current = onSelectFace;

  const applyScannedFaceRef = useRef(applyScannedFace);
  applyScannedFaceRef.current = applyScannedFace;

  const frameHistoryRef = useRef<SolidColor[][]>([]);
  const prevSmoothedRef = useRef<SolidColor[] | null>(null);
  const stableTicksRef = useRef<number>(0);
  const trackedBoxRef = useRef(DEFAULT_TRACKED_BOX);
  const cooldownUntilRef = useRef<number>(0);
  const lastCapturedRgbsRef = useRef<RgbColor[] | null>(null);
  const movedSinceCaptureRef = useRef<boolean>(true);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    frameHistoryRef.current = [];
    prevSmoothedRef.current = null;
    stableTicksRef.current = 0;
    setStabilityPct(0);
    setDraftScan((prev) => (prev && prev.face !== activeFace ? null : prev));
    setDraftBrush(null);
  }, [activeFace, flipHorizontal, facingMode, restartToken]);

  // Lock body scroll and listen for Escape while focused fullscreen scanner is open.
  useEffect(() => {
    if (!isScannerFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setScannerFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isScannerFullscreen]);

  // Ensure live video stays attached and playing when toggling between inline and fullscreen focus.
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (cameraStatus === 'active' && video && stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      if (video.paused) {
        void video.play().catch(() => {});
      }
    }
  }, [isScannerFullscreen, cameraStatus]);

  const pulseAutofocus = useCallback(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    const caps = (track.getCapabilities?.() as { focusMode?: string[] } | undefined)?.focusMode;
    if (caps?.includes('single-shot')) {
      void track
        .applyConstraints({ advanced: [{ focusMode: 'single-shot' } as MediaTrackConstraintSet] })
        .catch(() => {});
    }
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Manage live camera stream lifecycle cleanly on mount, facing switch, or unmount.
  useEffect(() => {
    if (!cameraEnabled) {
      stopStream();
      setCameraStatus('idle');
      setCameraErrorCode(null);
      autoFocusedOnceRef.current = false;
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setCameraStatus('insecure');
      setCameraErrorCode('HTTPS_REQUIRED');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraErrorCode('NO_MEDIA_DEVICES');
      return;
    }

    let cancelled = false;
    setCameraStatus('starting');
    setCameraErrorCode(null);

    const acquireWithFallback = async (): Promise<MediaStream> => {
      const primaryConstraints: MediaStreamConstraints = {
        video: selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, frameRate: { ideal: 30 } }
          : {
              facingMode: { ideal: facingMode },
              width: { ideal: 960 },
              height: { ideal: 720 },
              frameRate: { ideal: 30 },
            },
        audio: false,
      };

      let lastErr: unknown;
      try {
        return await navigator.mediaDevices.getUserMedia(primaryConstraints);
      } catch (primaryErr) {
        lastErr = primaryErr;
        const primaryName = primaryErr instanceof DOMException ? primaryErr.name : '';
        if (primaryName === 'NotAllowedError' || primaryName === 'PermissionDeniedError') {
          throw primaryErr;
        }
      }

      // Retry without resolution/facing constraints (fixes drivers rejecting 16:9 or facingMode).
      if (!selectedDeviceId) {
        try {
          return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (genericErr) {
          lastErr = genericErr;
          const genericName = genericErr instanceof DOMException ? genericErr.name : '';
          if (genericName === 'NotAllowedError' || genericName === 'PermissionDeniedError') {
            throw genericErr;
          }
        }
      }

      // Try each enumerated camera explicitly (skips busy/virtual/IR cameras to find the real webcam).
      const devs = await navigator.mediaDevices.enumerateDevices?.().catch(() => []);
      const videoInputs = Array.isArray(devs) ? devs.filter((d) => d.kind === 'videoinput') : [];
      if (!cancelled) {
        setVideoDevices(videoInputs);
      }
      for (const dev of videoInputs) {
        if (!dev.deviceId || dev.deviceId === selectedDeviceId) continue;
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: dev.deviceId } },
            audio: false,
          });
        } catch (devErr) {
          lastErr = devErr;
        }
      }

      throw lastErr;
    };

    const startCamera = async () => {
      try {
        stopStream();
        const stream = await acquireWithFallback();

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const primaryTrack = stream.getVideoTracks()[0];
        if (primaryTrack?.applyConstraints && primaryTrack.getCapabilities) {
          const caps = primaryTrack.getCapabilities() as { focusMode?: string[] } | undefined;
          if (caps?.focusMode?.includes('continuous')) {
            void primaryTrack
              .applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] })
              .catch(() => {});
          }
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // Autoplay fallback handled by user interaction
          });
        }

        const devices = await navigator.mediaDevices.enumerateDevices?.().catch(() => []);
        if (!cancelled && Array.isArray(devices)) {
          setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
        }

        setUploadedPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        setCameraStatus('active');
        setCameraErrorCode(null);
        if (!autoFocusedOnceRef.current) {
          autoFocusedOnceRef.current = true;
          setScannerFullscreen(true);
        }
      } catch (err) {
        if (cancelled) return;
        const devices = await navigator.mediaDevices.enumerateDevices?.().catch(() => []);
        if (!cancelled && Array.isArray(devices)) {
          setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
        }
        const errName = err instanceof DOMException ? err.name : 'CameraError';
        setCameraErrorCode(errName);
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraStatus('denied');
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setCameraStatus('busy');
        } else {
          setCameraStatus('unavailable');
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [cameraEnabled, facingMode, selectedDeviceId, restartToken, stopStream]);

  const expectedCenterColor = DEFAULT_FACE_COLOR[activeFace];
  const centerRaw = cubeState[CENTER_INDICES[activeFace]];
  const centerColor: SolidColor =
    lockCenters || centerRaw === 'X' ? expectedCenterColor : centerRaw;
  const centerMeta = COLOR_META[centerColor];
  const centerName = language === 'en' ? centerMeta.nameEn : centerMeta.nameVi;
  const nextFace =
    SCAN_FACE_ORDER[(SCAN_FACE_ORDER.indexOf(activeFace) + 1) % SCAN_FACE_ORDER.length];

  const triggerCaptureFlash = useCallback((face: FaceName) => {
    setCaptureFlashFace(face);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setCaptureFlashFace(null);
      flashTimerRef.current = null;
    }, 1150);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const commitScannedFace = useCallback(
    (
      targetFace: FaceName,
      sampledRgbs: RgbColor[],
      advanceAfter: boolean,
      overrideColors?: SolidColor[],
    ) => {
      const targetDefaultCenter = DEFAULT_FACE_COLOR[targetFace];
      const shouldUpdateWhitePoint =
        targetDefaultCenter === 'W' && isNeutralWhiteSample(sampledRgbs[4]);
      const nextCal: ScannerCalibration = {
        references: {
          ...calibrationRef.current.references,
          [targetDefaultCenter]: sampledRgbs[4],
        },
        whitePoint: shouldUpdateWhitePoint
          ? sampledRgbs[4]
          : calibrationRef.current.whitePoint,
      };
      calibrationRef.current = nextCal;
      setCalibration(nextCal);

      const classified = overrideColors
        ? [...overrideColors]
        : sampledRgbs.map((rgb) => classifyStickerRgb(rgb, nextCal));
      if (lockCentersRef.current) {
        classified[4] = targetDefaultCenter;
      }

      const nextScanned = { ...scannedFacesRef.current, [targetFace]: sampledRgbs };
      scannedFacesRef.current = nextScanned;
      setScannedFaces(nextScanned);
      applyScannedFaceRef.current(targetFace, classified);

      lastCapturedRgbsRef.current = sampledRgbs;
      movedSinceCaptureRef.current = false;
      cooldownUntilRef.current = Date.now() + TURN_COOLDOWN_MS;
      frameHistoryRef.current = [];
      prevSmoothedRef.current = null;
      stableTicksRef.current = 0;
      setStabilityPct(0);
      triggerCaptureFlash(targetFace);

      if (advanceAfter) {
        const nextUnscanned = SCAN_FACE_ORDER.find((f) => f !== targetFace && !nextScanned[f]);
        if (nextUnscanned) {
          onSelectFaceRef.current(nextUnscanned);
        } else if (isScannerFullscreenRef.current) {
          setScannerFullscreen(false);
        } else {
          const wrappedNext =
            SCAN_FACE_ORDER[(SCAN_FACE_ORDER.indexOf(targetFace) + 1) % SCAN_FACE_ORDER.length];
          onSelectFaceRef.current(wrappedNext);
        }
      }

      return classified;
    },
    [triggerCaptureFlash],
  );

  // Fast ~24fps sampler (fixed center grid by default, optional contour tracker) + 5-frame anti-jitter stabilizer.
  useEffect(() => {
    if (cameraStatus !== 'active') {
      if (!uploadedUrlRef.current) {
        setCubeLocked(false);
      }
      setStabilityPct(0);
      return;
    }

    let rafId = 0;
    let lastTick = 0;

    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }
    workCanvasRef.current.width = LIVE_CANVAS_SIZE;
    workCanvasRef.current.height = LIVE_CANVAS_SIZE;

    const tick = (now: number) => {
      if (now - lastTick >= TICK_INTERVAL_MS) {
        lastTick = now;
        const video = videoRef.current;
        const canvas = workCanvasRef.current;
        if (
          !draftScanRef.current &&
          video &&
          canvas &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.videoHeight > 0
        ) {
          if (canvas.width !== LIVE_CANVAS_SIZE) {
            canvas.width = LIVE_CANVAS_SIZE;
            canvas.height = LIVE_CANVAS_SIZE;
          }
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            const side = Math.min(vw, vh);
            const sx = (vw - side) / 2;
            const sy = (vh - side) / 2;
            ctx.drawImage(video, sx, sy, side, side, 0, 0, LIVE_CANVAS_SIZE, LIVE_CANVAS_SIZE);
            const imageData = ctx.getImageData(0, 0, LIVE_CANVAS_SIZE, LIVE_CANVAS_SIZE);

            const curFace = activeFaceRef.current;
            const useTracker = autoTrackRef.current || autoCaptureRef.current;

            let rawColors: SolidColor[];
            let rawRgbs: RgbColor[];
            let detFound = true;

            if (useTracker) {
              const det = detectCubeGridInBuffer(
                imageData.data,
                LIVE_CANVAS_SIZE,
                LIVE_CANVAS_SIZE,
                {
                  roiFraction: ROI_FRACTION,
                  flipHorizontal: flipRef.current,
                  calibration: calibrationRef.current,
                  expectedCenterColor: lockCentersRef.current
                    ? DEFAULT_FACE_COLOR[curFace]
                    : undefined,
                  minConfidence: 0.48,
                },
              );
              rawColors = det.sample.colors;
              rawRgbs = det.sample.rawRgbs;
              detFound = det.found;

              if (autoTrackRef.current) {
                const rawLeft = flipRef.current
                  ? (1 - (det.rect.x + det.rect.size) / LIVE_CANVAS_SIZE) * 100
                  : (det.rect.x / LIVE_CANVAS_SIZE) * 100;
                const rawTop = (det.rect.y / LIVE_CANVAS_SIZE) * 100;
                const rawSize = (det.rect.size / LIVE_CANVAS_SIZE) * 100;

                const prevBox = trackedBoxRef.current;
                const targetBox = det.found
                  ? { left: rawLeft, top: rawTop, size: rawSize }
                  : DEFAULT_TRACKED_BOX;
                const alpha = det.found ? 0.38 : 0.2;
                const nextBox = {
                  left: prevBox.left + (targetBox.left - prevBox.left) * alpha,
                  top: prevBox.top + (targetBox.top - prevBox.top) * alpha,
                  size: prevBox.size + (targetBox.size - prevBox.size) * alpha,
                };
                trackedBoxRef.current = nextBox;
                setTrackedBoxPct(nextBox);
                setCubeLocked(det.found);
              } else {
                trackedBoxRef.current = DEFAULT_TRACKED_BOX;
                setTrackedBoxPct(DEFAULT_TRACKED_BOX);
                setCubeLocked(true);
              }
            } else {
              const sample = sample3x3GridFromBuffer(
                imageData.data,
                LIVE_CANVAS_SIZE,
                LIVE_CANVAS_SIZE,
                {
                  roiFraction: ROI_FRACTION,
                  flipHorizontal: flipRef.current,
                  calibration: calibrationRef.current,
                },
              );
              rawColors = sample.colors;
              rawRgbs = sample.rawRgbs;
              trackedBoxRef.current = DEFAULT_TRACKED_BOX;
              setTrackedBoxPct(DEFAULT_TRACKED_BOX);
              setCubeLocked(true);
            }

            // Push into rolling 5-frame temporal median/mode filter
            const history = frameHistoryRef.current;
            history.push(rawColors);
            if (history.length > 5) history.shift();

            const smoothedColors = computeMajorityColors(history);
            setLiveColors(smoothedColors);
            setLiveRgbs(rawRgbs);

            // Track inter-face motion so auto-capture does not double-capture the old face
            if (lastCapturedRgbsRef.current && !movedSinceCaptureRef.current) {
              let rgbDiff = 0;
              for (let i = 0; i < 9; i++) {
                const a = rawRgbs[i];
                const b = lastCapturedRgbsRef.current[i];
                rgbDiff += (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3;
              }
              if (rgbDiff / 9 >= 14) {
                movedSinceCaptureRef.current = true;
              }
            }

            // Compute stability for optional auto-capture
            if (autoCaptureRef.current) {
              const nowMs = Date.now();
              const canAuto =
                !scannedFacesRef.current[curFace] &&
                nowMs >= cooldownUntilRef.current &&
                (movedSinceCaptureRef.current || nowMs >= cooldownUntilRef.current + 900);

              if (detFound) {
                const prevSmoothed = prevSmoothedRef.current;
                let sameCount = 0;
                if (prevSmoothed) {
                  for (let i = 0; i < 9; i++) {
                    if (prevSmoothed[i] === smoothedColors[i]) sameCount++;
                  }
                }
                prevSmoothedRef.current = smoothedColors;

                if (prevSmoothed && sameCount >= 8) {
                  stableTicksRef.current = Math.min(
                    STABILITY_FRAMES_REQUIRED,
                    stableTicksRef.current + 1,
                  );
                } else {
                  stableTicksRef.current = Math.max(0, stableTicksRef.current - 1);
                }
              } else {
                stableTicksRef.current = 0;
                prevSmoothedRef.current = null;
              }

              const pct = Math.min(
                100,
                Math.round((stableTicksRef.current / STABILITY_FRAMES_REQUIRED) * 100),
              );
              setStabilityPct(pct);

              if (canAuto && stableTicksRef.current >= STABILITY_FRAMES_REQUIRED) {
                commitScannedFace(curFace, rawRgbs, true);
              }
            } else {
              stableTicksRef.current = 0;
              prevSmoothedRef.current = null;
              setStabilityPct(0);
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraStatus, commitScannedFace]);

  // Freeze current frame into an inspectable 3x3 draft snapshot before committing to the cube.
  const handleTakeShutterPhoto = useCallback(() => {
    const video = videoRef.current;
    if (
      cameraStatus === 'active' &&
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      if (!workCanvasRef.current) {
        workCanvasRef.current = document.createElement('canvas');
      }
      const canvas = workCanvasRef.current;
      canvas.width = PHOTO_CANVAS_SIZE;
      canvas.height = PHOTO_CANVAS_SIZE;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const side = Math.min(vw, vh);
      const sx = (vw - side) / 2;
      const sy = (vh - side) / 2;

      ctx.save();
      if (flipRef.current) {
        ctx.translate(PHOTO_CANVAS_SIZE, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, sx, sy, side, side, 0, 0, PHOTO_CANVAS_SIZE, PHOTO_CANVAS_SIZE);
      ctx.restore();

      const imageData = ctx.getImageData(0, 0, PHOTO_CANVAS_SIZE, PHOTO_CANVAS_SIZE);
      let sampledRgbs: RgbColor[];
      let colors: SolidColor[];

      if (autoTrackRef.current) {
        const det = detectCubeGridInBuffer(
          imageData.data,
          PHOTO_CANVAS_SIZE,
          PHOTO_CANVAS_SIZE,
          {
            roiFraction: ROI_FRACTION,
            flipHorizontal: false,
            calibration: calibrationRef.current,
            expectedCenterColor: lockCentersRef.current ? DEFAULT_FACE_COLOR[activeFace] : undefined,
            minConfidence: 0.48,
          },
        );
        const snapped = det.found
          ? {
              left: (det.rect.x / PHOTO_CANVAS_SIZE) * 100,
              top: (det.rect.y / PHOTO_CANVAS_SIZE) * 100,
              size: (det.rect.size / PHOTO_CANVAS_SIZE) * 100,
            }
          : DEFAULT_TRACKED_BOX;
        trackedBoxRef.current = snapped;
        setTrackedBoxPct(snapped);
        setCubeLocked(det.found);
        sampledRgbs = det.sample.rawRgbs;
        colors = [...det.sample.colors];
      } else {
        const sample = sample3x3GridFromBuffer(
          imageData.data,
          PHOTO_CANVAS_SIZE,
          PHOTO_CANVAS_SIZE,
          {
            roiFraction: ROI_FRACTION,
            flipHorizontal: false,
            calibration: calibrationRef.current,
          },
        );
        trackedBoxRef.current = DEFAULT_TRACKED_BOX;
        setTrackedBoxPct(DEFAULT_TRACKED_BOX);
        setCubeLocked(true);
        sampledRgbs = sample.rawRgbs;
        colors = [...sample.colors];
      }

      if (lockCentersRef.current) {
        colors[4] = DEFAULT_FACE_COLOR[activeFace];
      }

      const previewUrl = canvas.toDataURL('image/jpeg', 0.9);
      setLiveColors(colors);
      setLiveRgbs(sampledRgbs);
      setDraftBrush(null);
      setDraftScan({
        face: activeFace,
        previewUrl,
        rgbs: sampledRgbs,
        colors,
        isUpload: false,
      });
      return;
    }

    if (uploadedPreviewUrl && liveRgbs && liveRgbs.length === 9) {
      const colors = liveRgbs.map((rgb) => classifyStickerRgb(rgb, calibrationRef.current));
      if (lockCenters) {
        colors[4] = DEFAULT_FACE_COLOR[activeFace];
      }
      setDraftBrush(null);
      setDraftScan({
        face: activeFace,
        previewUrl: uploadedPreviewUrl,
        rgbs: liveRgbs,
        colors,
        isUpload: true,
      });
    }
  }, [activeFace, cameraStatus, liveRgbs, lockCenters, uploadedPreviewUrl]);

  const handleCalibrateCenterOnly = () => {
    if (!liveRgbs || liveRgbs.length !== 9) return;
    const centerRgb = liveRgbs[4];
    setCalibration((prev) => ({
      references: {
        ...prev.references,
        [centerColor]: centerRgb,
      },
      whitePoint:
        centerColor === 'W' && isNeutralWhiteSample(centerRgb)
          ? centerRgb
          : prev.whitePoint,
    }));
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!workCanvasRef.current) {
        workCanvasRef.current = document.createElement('canvas');
      }
      const canvas = workCanvasRef.current;
      canvas.width = PHOTO_CANVAS_SIZE;
      canvas.height = PHOTO_CANVAS_SIZE;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }

      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, PHOTO_CANVAS_SIZE, PHOTO_CANVAS_SIZE);
      const imageData = ctx.getImageData(0, 0, PHOTO_CANVAS_SIZE, PHOTO_CANVAS_SIZE);

      const det = detectCubeGridInBuffer(
        imageData.data,
        PHOTO_CANVAS_SIZE,
        PHOTO_CANVAS_SIZE,
        {
          roiFraction: 0.72,
          flipHorizontal: false,
          calibration: calibrationRef.current,
          expectedCenterColor: lockCenters ? DEFAULT_FACE_COLOR[activeFace] : undefined,
          minConfidence: 0.45,
        },
      );

      const box = {
        left: (det.rect.x / PHOTO_CANVAS_SIZE) * 100,
        top: (det.rect.y / PHOTO_CANVAS_SIZE) * 100,
        size: (det.rect.size / PHOTO_CANVAS_SIZE) * 100,
      };
      trackedBoxRef.current = box;
      setTrackedBoxPct(box);
      setCubeLocked(det.found);

      const classified = [...det.sample.colors];
      if (lockCenters) {
        classified[4] = DEFAULT_FACE_COLOR[activeFace];
      }

      setLiveColors(classified);
      setLiveRgbs(det.sample.rawRgbs);
      setCameraEnabled(false);
      setUploadedPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setDraftBrush(null);
      setDraftScan({
        face: activeFace,
        previewUrl: url,
        rgbs: det.sample.rawRgbs,
        colors: classified,
        isUpload: true,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleDraftCellClick = (cellIdx: number) => {
    if (!draftScan) return;
    if (lockCenters && cellIdx === 4) return;
    const current = draftScan.colors[cellIdx];
    const nextColor =
      draftBrush ??
      SOLID_COLORS[(SOLID_COLORS.indexOf(current) + 1) % SOLID_COLORS.length];
    const nextColors = [...draftScan.colors];
    nextColors[cellIdx] = nextColor;
    setDraftScan({ ...draftScan, colors: nextColors });
    setLiveColors(nextColors);
  };

  const handleRetakeDraft = () => {
    const wasUpload = draftScan?.isUpload;
    setDraftScan(null);
    setDraftBrush(null);
    if (wasUpload) {
      setUploadedPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setLiveColors(null);
      setLiveRgbs(null);
      setCubeLocked(false);
    }
  };

  const handleConfirmDraftFace = () => {
    if (!draftScan) return;
    const confirmed = draftScan;
    setDraftScan(null);
    setDraftBrush(null);
    if (confirmed.isUpload) {
      setUploadedPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    }
    commitScannedFace(confirmed.face, confirmed.rgbs, true, confirmed.colors);
  };

  const handleReclassifyAllScanned = () => {
    const entries = Object.entries(scannedFaces) as Array<[FaceName, RgbColor[] | undefined]>;
    for (const [face, rgbs] of entries) {
      if (!rgbs || rgbs.length !== 9) continue;
      const updated = rgbs.map((rgb) => classifyStickerRgb(rgb, calibration));
      if (lockCenters) {
        updated[4] = DEFAULT_FACE_COLOR[face];
      }
      applyScannedFace(face, updated);
    }
  };

  const calibratedCount = Object.keys(calibration.references ?? {}).length;
  const scannedCount = Object.keys(scannedFaces).length;
  const neighbors = FACE_NEIGHBORS[activeFace];
  const faceOffset = FACE_ORDER.indexOf(activeFace) * 9;
  const canCapture = cameraStatus === 'active' || (!!uploadedPreviewUrl && !!liveRgbs);
  const confirmTargetFace = draftScan?.face ?? activeFace;
  const isLastUnscannedFace = SCAN_FACE_ORDER.every(
    (f) => f === confirmTargetFace || !!scannedFaces[f],
  );
  const confirmNextFace =
    SCAN_FACE_ORDER.find((f) => f !== confirmTargetFace && !scannedFaces[f]) ?? nextFace;

  const secondaryBtnClass = isScannerFullscreen
    ? 'bg-[#14171D] hover:bg-zinc-800 border-zinc-700 text-zinc-100'
    : 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700 dark:bg-[#14171D] dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-200';

  const renderFaceProgressStrip = (fullscreenSurface: boolean) => (
    <div className="grid grid-cols-6 gap-1.5">
      {SCAN_FACE_ORDER.map((face) => {
        const offset = FACE_ORDER.indexOf(face) * 9;
        const isCurrent = activeFace === face;
        const isScanned = !!scannedFaces[face];
        const filledOuter = [0, 1, 2, 3, 5, 6, 7, 8].filter(
          (slot) => cubeState[offset + slot] !== 'X',
        ).length;
        const dotColor = COLOR_META[DEFAULT_FACE_COLOR[face]].hex;

        return (
          <button
            key={face}
            type="button"
            data-testid={fullscreenSurface ? `camera-fs-face-btn-${face}` : `camera-face-btn-${face}`}
            onClick={() => onSelectFace(face)}
            className={`btn-tactile flex flex-col items-center p-1.5 rounded-lg border text-center cursor-pointer ${
              isCurrent
                ? 'bg-[#0066FF]/15 border-[#0066FF]'
                : isScanned
                ? 'bg-emerald-500/[0.1] border-emerald-500/40'
                : fullscreenSurface
                ? 'bg-[#111317] border-zinc-800 hover:border-zinc-600'
                : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 dark:bg-[#0D0F12] dark:border-zinc-800 dark:hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                style={{ backgroundColor: dotColor }}
              />
              <span
                className={`text-[11px] font-mono font-extrabold ${
                  fullscreenSurface ? 'text-zinc-100' : 'text-zinc-950 dark:text-zinc-100'
                }`}
              >
                {face}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-0.5 text-[10px] font-mono font-bold tabular-nums ${
                fullscreenSurface ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {isScanned ? <Check className="w-2.5 h-2.5 text-emerald-500" /> : null}
              {filledOuter}/8
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div data-testid="camera-scanner-panel" className="space-y-3">
      {/* Inline 6-Face Scan Progress Selector */}
      {!isScannerFullscreen && renderFaceProgressStrip(false)}

      {/* Camera Viewfinder + Calibration + Compass Container (expands cleanly into Fullscreen Focus) */}
      <div
        data-testid={isScannerFullscreen ? 'camera-fullscreen-overlay' : undefined}
        className={
          isScannerFullscreen
            ? 'fixed inset-0 !m-0 z-50 bg-[#090A0C] text-zinc-100 flex flex-col justify-between p-3 sm:p-5 gap-2.5 overflow-y-auto'
            : 'studio-inset p-3 space-y-2.5'
        }
      >
        <div className={isScannerFullscreen ? 'max-w-xl mx-auto w-full space-y-2 shrink-0' : 'space-y-2.5'}>
          <div
            className={
              isScannerFullscreen
                ? 'flex items-start justify-between gap-2'
                : 'flex items-center justify-between gap-2 flex-wrap'
            }
          >
            <div
              className={`min-w-0 flex-1 flex items-start gap-1.5 text-xs font-bold leading-snug ${
                isScannerFullscreen ? 'text-zinc-100' : 'text-zinc-900 dark:text-zinc-100'
              }`}
            >
              <span
                className="w-3.5 h-3.5 mt-0.5 rounded border border-black/30 shrink-0"
                style={{ backgroundColor: centerMeta.hex }}
              />
              <span>{t.facingHint(activeFace, centerName)}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[11px] font-mono font-semibold tabular-nums ${
                  isScannerFullscreen ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {t.scannedCount(scannedCount)}
              </span>

              {isScannerFullscreen ? (
                <button
                  type="button"
                  data-testid="camera-close-dialog-btn"
                  onClick={() => {
                    setDraftScan(null);
                    setDraftBrush(null);
                    setScannerFullscreen(false);
                  }}
                  className="btn-tactile min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.closeDialogBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="camera-fullscreen-btn"
                  onClick={() => setScannerFullscreen(true)}
                  className="btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700 dark:bg-[#14171D] dark:hover:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <Maximize2 className="w-3 h-3 text-[#0066FF] dark:text-blue-400" />
                  <span>{t.expandBtn}</span>
                </button>
              )}
            </div>
          </div>

          {isScannerFullscreen && renderFaceProgressStrip(true)}

          {/* Camera Toolbar: Flip Cam, Mirror, Auto-Capture, Upload, Power */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {cameraEnabled ? (
                <button
                  type="button"
                  onClick={() => setCameraEnabled(false)}
                  className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${secondaryBtnClass}`}
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  {t.stopBtn}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="camera-start-btn"
                  onClick={() => {
                    setCameraEnabled(true);
                    setRestartToken((n) => n + 1);
                  }}
                  className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0066FF] hover:bg-[#1D74FF] text-white cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {t.startBtn}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectedDeviceId('');
                  setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
                }}
                className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${secondaryBtnClass}`}
              >
                <SwitchCamera className="w-3.5 h-3.5" />
                {t.switchCameraBtn}
              </button>

              <button
                type="button"
                onClick={() => setFlipHorizontal((f) => !f)}
                className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  flipHorizontal
                    ? 'bg-[#0066FF]/15 border-[#0066FF] text-blue-300'
                    : secondaryBtnClass
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                {t.mirrorBtn}
              </button>

              <button
                type="button"
                data-testid="camera-autotrack-toggle"
                onClick={() => {
                  setAutoTrackEnabled((prev) => {
                    const next = !prev;
                    if (!next) {
                      trackedBoxRef.current = DEFAULT_TRACKED_BOX;
                      setTrackedBoxPct(DEFAULT_TRACKED_BOX);
                    }
                    return next;
                  });
                }}
                className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  autoTrackEnabled
                    ? 'bg-[#0066FF] border-[#0066FF] text-white'
                    : secondaryBtnClass
                }`}
              >
                <Scan className="w-3.5 h-3.5" />
                {t.autoTrackToggle}
              </button>

              <button
                type="button"
                data-testid="camera-autoscan-toggle"
                onClick={() => setAutoCaptureEnabled((a) => !a)}
                className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  autoCaptureEnabled
                    ? 'bg-[#0066FF] border-[#0066FF] text-white'
                    : secondaryBtnClass
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                {t.autoScanToggle}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <label
                className={`btn-tactile inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer sm:hidden ${secondaryBtnClass}`}
              >
                <Camera className="w-3.5 h-3.5 text-[#0066FF] dark:text-blue-400" />
                <span>{t.captureNativeBtn}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleUploadPhoto}
                  className="sr-only"
                />
              </label>

              <label
                className={`btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${secondaryBtnClass}`}
              >
                <Upload className="w-3.5 h-3.5 text-[#0066FF] dark:text-blue-400" />
                <span>{t.uploadBtn}</span>
                <input
                  type="file"
                  accept="image/*"
                  data-testid="camera-upload-input"
                  onChange={handleUploadPhoto}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {videoDevices.length > 1 && (
            <div className="flex items-center gap-2 text-[11px]">
              <span
                className={`shrink-0 ${
                  isScannerFullscreen ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {t.cameraSelectLabel}
              </span>
              <select
                value={selectedDeviceId}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  setRestartToken((n) => n + 1);
                }}
                className={`flex-1 min-w-0 px-2 py-1 rounded-md border text-[11px] ${
                  isScannerFullscreen
                    ? 'bg-[#14171D] border-zinc-700 text-zinc-200'
                    : 'bg-white dark:bg-[#14171D] border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200'
                }`}
              >
                <option value="">Auto</option>
                {videoDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Neighbor Compass + Square Reticle Stage */}
        <div
          className={
            isScannerFullscreen
              ? 'shrink-0 my-auto flex flex-col items-center gap-1.5 py-1'
              : 'flex flex-col items-center gap-2 pt-1'
          }
        >
          {renderEdgeHintBadge(tp.edgeTop, neighbors.top)}

          {/* Square Camera Reticle Container (click inline to focus fullscreen; click in focus to refocus lens) */}
          <div
            role={!draftScan && (cameraStatus === 'active' || uploadedPreviewUrl) ? 'button' : undefined}
            tabIndex={!draftScan && (cameraStatus === 'active' || uploadedPreviewUrl) ? 0 : undefined}
            onClick={() => {
              if (draftScan) return;
              if (cameraStatus !== 'active' && !uploadedPreviewUrl) return;
              if (!isScannerFullscreen) {
                setScannerFullscreen(true);
              } else {
                pulseAutofocus();
              }
            }}
            onKeyDown={(e) => {
              if (
                !draftScan &&
                e.key === 'Enter' &&
                (cameraStatus === 'active' || uploadedPreviewUrl)
              ) {
                if (!isScannerFullscreen) setScannerFullscreen(true);
                else pulseAutofocus();
              }
            }}
            className={`relative aspect-square rounded-xl overflow-hidden bg-zinc-950 border shrink-0 transition-all ${
              isScannerFullscreen
                ? draftScan
                  ? 'w-[min(78vw,30dvh)] sm:w-[min(80vw,42dvh)] max-w-[440px] border-zinc-700'
                  : 'w-[min(86vw,38dvh)] sm:w-[min(86vw,50dvh)] max-w-[500px] border-zinc-700'
                : 'w-full max-w-[248px] sm:max-w-[260px] border-zinc-300 dark:border-zinc-700'
            } ${draftScan ? '' : isScannerFullscreen ? 'cursor-crosshair' : 'cursor-pointer'}`}
          >
              {/* Video element stays mounted whenever camera is enabled so ref binds cleanly */}
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover ${
                  flipHorizontal ? '-scale-x-100' : ''
                } ${cameraStatus === 'active' && !draftScan ? 'opacity-100' : 'opacity-0'}`}
              />

              {draftScan ? (
                <img
                  src={draftScan.previewUrl}
                  data-testid="camera-frozen-preview"
                  alt={draftScan.face}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                uploadedPreviewUrl &&
                cameraStatus !== 'active' && (
                  <img
                    src={uploadedPreviewUrl}
                    alt={activeFace}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )
              )}

              {/* 3x3 Reticle (fixed center guide by default, optional contour box when Auto-Track is on) */}
              {(cameraStatus === 'active' || !!uploadedPreviewUrl || !!draftScan) && (
                <>
                  <div
                    data-testid="camera-tracking-reticle"
                    style={{
                      left: `${trackedBoxPct.left}%`,
                      top: `${trackedBoxPct.top}%`,
                      width: `${trackedBoxPct.size}%`,
                      height: `${trackedBoxPct.size}%`,
                    }}
                    className={`pointer-events-none absolute rounded-lg border-2 shadow-[0_0_0_9999px_rgba(9,10,12,0.48)] grid grid-cols-3 grid-rows-3 gap-0.5 p-0.5 transition-[left,top,width,height,border-color] duration-100 ease-out ${
                      draftScan || captureFlashFace
                        ? 'border-emerald-400'
                        : !autoTrackEnabled || cubeLocked
                        ? 'border-[#0066FF]'
                        : 'border-white/55 border-dashed'
                    }`}
                  >
                    {Array.from({ length: 9 }, (_, idx) => {
                      const predicted = draftScan ? draftScan.colors[idx] : liveColors?.[idx];
                      const predictedHex = predicted ? COLOR_META[predicted].hex : undefined;
                      return (
                        <div
                          key={idx}
                          className="relative rounded border border-white/40 flex items-end justify-end p-1"
                        >
                          {idx === 4 && (
                            <span
                              className="absolute top-1 left-1 w-2.5 h-2.5 rounded-full border border-white/80"
                              style={{ backgroundColor: centerMeta.hex }}
                            />
                          )}
                          {predictedHex && (
                            <span
                              className="w-3.5 h-3.5 rounded-sm border border-black/50 shadow-sm"
                              style={{ backgroundColor: predictedHex }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Live Tracking / Fixed Guide / Captured Status Pill */}
                  {(cameraStatus === 'active' || captureFlashFace) && !draftScan && (
                    <div className="pointer-events-none absolute bottom-2 inset-x-2 flex justify-center">
                      <div
                        className={`max-w-full px-2.5 py-1 rounded-md backdrop-blur-md border text-[10px] font-semibold tracking-tight truncate ${
                          captureFlashFace
                            ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200'
                            : !autoTrackEnabled || cubeLocked
                            ? 'bg-zinc-950/85 border-[#0066FF]/70 text-zinc-100'
                            : 'bg-zinc-950/75 border-zinc-700 text-zinc-300'
                        }`}
                      >
                        <div>
                          {captureFlashFace
                            ? t.statusCapturedFlash(captureFlashFace)
                            : !autoTrackEnabled
                            ? t.fixedGridHint
                            : cubeLocked
                            ? autoCaptureEnabled
                              ? t.statusLockedHold(stabilityPct)
                              : t.statusLockedReady
                            : t.statusSearching}
                        </div>
                        {cubeLocked && autoCaptureEnabled && !captureFlashFace && (
                          <div className="mt-1 h-0.5 w-full rounded-full bg-zinc-700 overflow-hidden">
                            <div
                              className="h-full bg-[#0066FF] transition-all duration-75"
                              style={{ width: `${stabilityPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Camera Status Overlays */}
              {cameraStatus !== 'active' && !uploadedPreviewUrl && !draftScan && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-3.5 text-center gap-2 bg-zinc-900/95 text-zinc-200">
                  {cameraStatus === 'starting' ? (
                    <>
                      <RefreshCw className="w-6 h-6 text-[#0066FF] animate-spin" />
                      <p className="text-xs font-medium text-zinc-300">{t.startingCamera}</p>
                    </>
                  ) : (
                    <>
                      <CameraOff className="w-5 h-5 text-zinc-400 shrink-0" />
                      {cameraErrorCode && (
                        <span
                          data-testid="camera-error-code"
                          className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 font-mono text-[10px] text-amber-300"
                        >
                          {cameraErrorCode}
                        </span>
                      )}
                      <p className="text-[11px] leading-snug text-zinc-300">
                        {cameraStatus === 'denied'
                          ? t.cameraPermissionDenied
                          : cameraStatus === 'busy'
                          ? t.cameraBusy
                          : cameraStatus === 'insecure'
                          ? t.cameraHttpsRequired
                          : t.cameraUnavailable}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCameraEnabled(true);
                            setRestartToken((n) => n + 1);
                          }}
                          className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0066FF] hover:bg-[#1D74FF] text-white cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          {cameraEnabled ? t.retryBtn : t.startBtn}
                        </button>
                        <label className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 cursor-pointer">
                          <Camera className="w-3 h-3 text-blue-400" />
                          <span>{t.captureNativeBtn}</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleUploadPhoto}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </>
                  )}
                </div>
              )}
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            {renderEdgeHintBadge(tp.edgeLeft, neighbors.left)}
            {renderEdgeHintBadge(tp.edgeRight, neighbors.right)}
          </div>

          {renderEdgeHintBadge(tp.edgeBottom, neighbors.bottom)}
        </div>

        {/* Capture Actions + Confirm Stage + Calibration Dock */}
        <div
          className={
            isScannerFullscreen
              ? 'max-w-md mx-auto w-full space-y-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] shrink-0'
              : 'space-y-2.5'
          }
        >
          {draftScan ? (
            <div data-testid="camera-confirm-dock" className="space-y-2 pt-1">
              <p
                className={`text-[11px] font-medium leading-snug ${
                  isScannerFullscreen ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.confirmHint}
              </p>

              <div className="flex items-center gap-3">
                <div
                  data-testid="camera-confirm-grid"
                  className={`grid grid-cols-3 gap-1 p-1.5 rounded-lg border shrink-0 ${
                    isScannerFullscreen
                      ? 'bg-[#14171D] border-zinc-700'
                      : 'bg-zinc-200/80 dark:bg-[#14171D] border-zinc-300 dark:border-zinc-800'
                  }`}
                >
                  {draftScan.colors.map((cellColor, cellIdx) => {
                    const isCenter = cellIdx === 4;
                    const isLockedCenter = lockCenters && isCenter;
                    return (
                      <button
                        key={cellIdx}
                        type="button"
                        data-testid={`camera-draft-cell-${cellIdx}`}
                        disabled={isLockedCenter}
                        onClick={() => handleDraftCellClick(cellIdx)}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-md border-2 flex items-center justify-center transition ${
                          isLockedCenter
                            ? 'cursor-default border-black/35'
                            : 'border-white/30 hover:border-[#0066FF] cursor-pointer active:scale-95'
                        }`}
                        style={{ backgroundColor: COLOR_META[cellColor].hex }}
                      >
                        {isCenter && (
                          <span className="w-2 h-2 rounded-full bg-zinc-900/60" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-1.5 flex-1">
                  {SOLID_COLORS.map((color) => {
                    const isBrushSelected = draftBrush === color;
                    const meta = COLOR_META[color];
                    return (
                      <button
                        key={color}
                        type="button"
                        data-testid={`camera-draft-brush-${color}`}
                        onClick={() =>
                          setDraftBrush((prev) => (prev === color ? null : color))
                        }
                        className={`btn-tactile min-h-[36px] flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          isBrushSelected
                            ? 'bg-[#0066FF]/15 border-[#0066FF] ring-1 ring-[#0066FF] text-[#0066FF] dark:text-white'
                            : secondaryBtnClass
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded border border-black/25 shrink-0"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <span>{color}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="camera-retake-btn"
                  onClick={handleRetakeDraft}
                  className={`btn-tactile min-h-[48px] col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border cursor-pointer ${secondaryBtnClass}`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.retakeBtn}</span>
                </button>

                <button
                  type="button"
                  data-testid="camera-confirm-face-btn"
                  onClick={handleConfirmDraftFace}
                  className="btn-tactile min-h-[48px] col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {isLastUnscannedFace
                      ? t.confirmFaceDoneBtn(confirmTargetFace)
                      : t.confirmFaceNextBtn(confirmTargetFace, confirmNextFace)}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={!canCapture}
                data-testid="camera-shutter-btn"
                onClick={handleTakeShutterPhoto}
                className="btn-tactile btn-primary-studio min-h-[48px] col-span-2 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#2997FF] text-white disabled:opacity-45 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{t.shutterBtn(activeFace)}</span>
              </button>

              <button
                type="button"
                disabled={!canCapture}
                data-testid="camera-calibrate-center-btn"
                onClick={handleCalibrateCenterOnly}
                className={`btn-tactile min-h-[40px] col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border disabled:opacity-45 cursor-pointer ${secondaryBtnClass}`}
              >
                <Pipette className="w-3.5 h-3.5 text-amber-500" />
                {t.calibrateBtn}
              </button>

              {isScannerFullscreen && scannedCount >= 6 && (
                <button
                  type="button"
                  data-testid="camera-finish-fullscreen-btn"
                  onClick={() => setScannerFullscreen(false)}
                  className="btn-tactile min-h-[44px] col-span-2 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{t.finishFullscreenBtn}</span>
                </button>
              )}
            </div>
          )}

          {/* Room Lighting Calibration Row */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t ${
              isScannerFullscreen ? 'border-zinc-800' : 'border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[11px] font-mono font-semibold tabular-nums ${
                  isScannerFullscreen ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.calBadge(calibratedCount)}
              </span>
              <div className="flex items-center gap-1">
                {SOLID_COLORS.map((c) => {
                  const isCal = !!calibration.references?.[c];
                  return (
                    <span
                      key={c}
                      title={language === 'en' ? COLOR_META[c].nameEn : COLOR_META[c].nameVi}
                      className={`w-3 h-3 rounded-sm border ${
                        isCal
                          ? 'ring-1 ring-[#0066FF] border-white dark:border-zinc-900 opacity-100'
                          : 'border-zinc-400/50 opacity-30'
                      }`}
                      style={{ backgroundColor: COLOR_META[c].hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {scannedCount >= 2 && calibratedCount >= 2 && (
                <button
                  type="button"
                  data-testid="camera-reclassify-btn"
                  onClick={handleReclassifyAllScanned}
                  className="btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-[#0066FF]/15 border border-[#0066FF]/50 text-[#0066FF] dark:text-blue-300 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t.reclassifyBtn(calibratedCount)}
                </button>
              )}
              {calibratedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCalibration({})}
                  className={`btn-tactile inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                    isScannerFullscreen
                      ? 'text-zinc-400 hover:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  {t.resetCalBtn}
                </button>
              )}
            </div>
          </div>

          {!isScannerFullscreen && (
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {t.centerAutoNote}
            </p>
          )}
        </div>
      </div>

      {/* Quick 2-Way Review & Glare Fix Strip for Active Face */}
      <div className="studio-inset p-3 space-y-2">
        <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
          {t.resultGridLabel}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div
            data-testid="camera-result-grid"
            className="grid grid-cols-3 gap-1 p-1.5 rounded-lg bg-zinc-200/80 dark:bg-[#14171D] border border-zinc-300 dark:border-zinc-800 shrink-0"
          >
            {Array.from({ length: 9 }, (_, localIdx) => {
              const globalIdx = faceOffset + localIdx;
              const cellColor = cubeState[globalIdx];
              const isCenter = isCenterIndex(globalIdx);
              const isLocked = lockCenters && isCenter;
              const isErr = errorSet.has(globalIdx);

              return (
                <button
                  key={localIdx}
                  type="button"
                  data-testid={`camera-cell-${localIdx}`}
                  onClick={() => paintSticker(globalIdx)}
                  className={`w-10 h-10 rounded-md border-2 flex items-center justify-center transition ${
                    isLocked
                      ? 'cursor-default border-black/25'
                      : isErr
                      ? 'border-rose-500 ring-1 ring-rose-400/60 cursor-pointer'
                      : 'border-zinc-400/50 dark:border-zinc-700 hover:border-[#0066FF] cursor-pointer active:scale-95'
                  }`}
                  style={{ backgroundColor: COLOR_META[cellColor].hex }}
                >
                  {isCenter ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-900/60" />
                  ) : cellColor === 'X' ? (
                    <span className="text-[11px] font-bold text-zinc-400">?</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-1.5 flex-1 w-full">
            {SOLID_COLORS.map((color) => {
              const meta = COLOR_META[color];
              const count = counts[color];
              const isSelected = selectedColor === color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`btn-tactile flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg border cursor-pointer ${
                    isSelected
                      ? 'bg-[#0066FF]/10 border-[#0066FF] dark:bg-blue-500/15 dark:border-blue-500'
                      : 'bg-white border-zinc-200 hover:border-zinc-300 dark:bg-[#14171D] dark:border-zinc-800 dark:hover:border-zinc-700'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded border border-black/25 shrink-0"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span
                    className={`text-[10px] font-mono font-bold tabular-nums ${
                      count === 9
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : count > 9
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {count}/9
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
