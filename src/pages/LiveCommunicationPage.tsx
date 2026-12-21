import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CloudOff,
  Eye,
  EyeOff,
  History,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Vibrate,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { GestureStabilizer } from '../cv/stabilizer';
import { startAdaptiveFrameLoop } from '../cv/frameLoop';
import { clearHandLandmarks, drawHandLandmarks } from '../cv/landmarkRenderer';
import { CATEGORY_LABELS, CATEGORY_ORDER } from '../data/gestures';
import {
  getActiveGestures,
  markGestureRecentlyUsed,
  REGISTRY_UPDATED_EVENT,
} from '../services/gestureRegistry';
import { useCamera } from '../hooks/useCamera';
import {
  detectHandsOnVideoFrame,
  getHandLandmarker,
  preloadHandLandmarker,
} from '../services/mediapipe';
import {
  addHistoryRecord,
  HISTORY_UPDATED_EVENT,
  listHistory,
} from '../services/historyStorage';
import {
  getBrowserCapabilities,
  triggerHapticFeedback,
  useFullscreen,
  useScreenOrientation,
} from '../services/deviceCapabilities';
import { useAccessibility } from '../context/AccessibilityContext';
import { useAuth } from '../context/AuthContext';
import { useSpeech } from '../context/SpeechContext';
import { useSync } from '../context/SyncContext';
import { ScanningIndicator } from '../components/ScanningIndicator';
import { StatusBadge } from '../components/StatusBadge';
import type {
  CommunicationHistoryRecord,
  GestureCategory,
  GestureDefinition,
  ModelStatus,
  RecognitionPipelineState,
  StabilizedRecognitionState,
} from '../types/gesture';

const INITIAL_RECOGNITION: StabilizedRecognitionState = {
  status: 'idle',
  pipelineState: 'INITIALIZING',
  candidateGesture: null,
  confirmedGesture: null,
  confidence: 0,
  stabilityProgress: 0,
  handCount: 0,
  message: 'Preparing camera and hand tracking...',
  shouldSpeakAndSave: false,
  confirmationId: 0,
  recognitionLatencyMs: null,
  frameClassification: null,
};

export function LiveCommunicationPage() {
  const { user } = useAuth();
  const { hapticsEnabled, toggleHaptics } = useAccessibility();
  const { isOnline, pendingCount, isSyncing, retrySync, reportBackendStatus } =
    useSync();
  const {
    isSupported: speechSupported,
    isSpeaking,
    options: speechOptions,
    voices,
    speak,
    speakAuto,
    toggleMute,
    setAutoSpeak,
    setVoiceURI,
    setRate,
    unlockMobileSpeech,
  } = useSpeech();

  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    actualFacingMode,
    isMirrored,
    hasMultipleCameras,
    startCamera,
    stopCamera,
    switchCamera,
  } = useCamera({ autoStart: true });

  const caps = useMemo(() => getBrowserCapabilities(), []);
  const { orientation, isPortrait } = useScreenOrientation();
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const {
    isFullscreen,
    isExpandedMode,
    fullscreenNotice,
    clearFullscreenNotice,
    toggleFullscreen,
    exitExpanded,
  } = useFullscreen(workspaceRef);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stabilizerRef = useRef(new GestureStabilizer());

  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle');
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelRetryNonce, setModelRetryNonce] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [cameraFit, setCameraFit] = useState<'cover' | 'contain'>('cover');
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [recognition, setRecognition] =
    useState<StabilizedRecognitionState>(INITIAL_RECOGNITION);
  const [recentMessages, setRecentMessages] = useState<CommunicationHistoryRecord[]>([]);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [capabilityNotice, setCapabilityNotice] = useState<string | null>(null);
  const [activeGestures, setActiveGestures] = useState<GestureDefinition[]>(() =>
    getActiveGestures(),
  );
  const [quickRefCategory, setQuickRefCategory] = useState<'all' | GestureCategory>(
    'basic',
  );
  const [hasSeenHandOnce, setHasSeenHandOnce] = useState(false);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const showLandmarksRef = useRef(showLandmarks);
  showLandmarksRef.current = showLandmarks;
  const cameraFitRef = useRef(cameraFit);
  cameraFitRef.current = cameraFit;
  const hapticsEnabledRef = useRef(hapticsEnabled);
  hapticsEnabledRef.current = hapticsEnabled;
  const speakAutoRef = useRef(speakAuto);
  speakAutoRef.current = speakAuto;
  const reportBackendStatusRef = useRef(reportBackendStatus);
  reportBackendStatusRef.current = reportBackendStatus;
  const userIdRef = useRef(user?.id ?? null);
  userIdRef.current = user?.id ?? null;
  const activeGesturesRef = useRef(activeGestures);
  activeGesturesRef.current = activeGestures;

  const hasSeenHandOnceRef = useRef(false);
  const pipelineStateRef = useRef<RecognitionPipelineState>('INITIALIZING');
  const lastHandledConfirmationIdRef = useRef(0);
  const lastUiSnapshotRef = useRef<{
    status: string;
    pipelineState: RecognitionPipelineState;
    handCount: number;
    candidateId: string | null;
    confirmedId: string | null;
    confirmationId: number;
    progressStep: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    preloadHandLandmarker();
  }, []);

  const refreshRecent = useCallback(async () => {
    const { records, warning, backendReachable } = await listHistory(
      user?.id ?? null,
    );
    setRecentMessages(records.slice(0, 5));
    if (warning) setStorageWarning(warning);
    if (user?.id && typeof backendReachable === 'boolean') {
      reportBackendStatusRef.current(backendReachable, warning ?? null);
    }
  }, [user?.id]);

  useEffect(() => {
    void refreshRecent();
    const onUpdated = () => void refreshRecent();
    const onRegistryUpdated = () => setActiveGestures(getActiveGestures());
    window.addEventListener(HISTORY_UPDATED_EVENT, onUpdated);
    window.addEventListener(REGISTRY_UPDATED_EVENT, onRegistryUpdated);
    return () => {
      window.removeEventListener(HISTORY_UPDATED_EVENT, onUpdated);
      window.removeEventListener(REGISTRY_UPDATED_EVENT, onRegistryUpdated);
    };
  }, [refreshRecent]);

  const loadModelAndStartDetection = useCallback(() => {
    setModelError(null);
    setModelRetryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (cameraStatus !== 'active') {
      if (canvasRef.current) {
        clearHandLandmarks(canvasRef.current);
      }
      if (cameraStatus === 'requesting') {
        // Clear previous camera lens motion history cleanly before stream switch completes
        stabilizerRef.current.reset();
        lastUiSnapshotRef.current = null;
      } else if (cameraStatus === 'stopped') {
        stabilizerRef.current.reset();
        hasSeenHandOnceRef.current = false;
        setHasSeenHandOnce(false);
        setLastLatencyMs(null);
        lastHandledConfirmationIdRef.current = 0;
        lastUiSnapshotRef.current = null;
        pipelineStateRef.current = 'WAITING_FOR_HAND';
        setRecognition((prev) => ({
          ...prev,
          status: 'idle',
          pipelineState: 'WAITING_FOR_HAND',
          stabilityProgress: 0,
          handCount: 0,
          message: 'Camera stopped. Start the camera to resume recognition.',
        }));
      } else if (
        cameraStatus === 'denied' ||
        cameraStatus === 'unavailable' ||
        cameraStatus === 'unsupported' ||
        cameraStatus === 'error'
      ) {
        pipelineStateRef.current = 'ERROR';
      }
      return;
    }

    let cancelled = false;
    let stopLoop: (() => void) | null = null;

    async function runLoop() {
      setModelStatus('loading');
      setModelError(null);
      pipelineStateRef.current = 'INITIALIZING';

      try {
        const landmarker = await getHandLandmarker();
        if (cancelled) return;
        setModelStatus('ready');
        pipelineStateRef.current = 'WAITING_FOR_HAND';
        setRecognition((prev) => ({
          ...prev,
          status: 'no_hand',
          pipelineState: 'WAITING_FOR_HAND',
          message: 'Camera Ready',
        }));

        const video = videoRef.current;
        if (!video) return;

        stopLoop = startAdaptiveFrameLoop({
          video,
          isPaused: () => isPausedRef.current,
          getPipelineState: () => pipelineStateRef.current,
          onFrame: (now) => {
            if (cancelled) return;
            const canvas = canvasRef.current;
            const result = detectHandsOnVideoFrame(landmarker, video, now);
            const hands = result?.landmarks ?? [];

            if (canvas) {
              if (showLandmarksRef.current && !isPausedRef.current) {
                drawHandLandmarks(canvas, hands, {
                  mirrored: isMirrored,
                  videoWidth: video.videoWidth,
                  videoHeight: video.videoHeight,
                  objectFit: cameraFitRef.current,
                });
              } else {
                clearHandLandmarks(canvas);
              }
            }

            if (hands.length > 0 && !hasSeenHandOnceRef.current) {
              hasSeenHandOnceRef.current = true;
              setHasSeenHandOnce(true);
            }

            const aspectRatio = video.videoWidth / Math.max(1, video.videoHeight);
            const nextState = stabilizerRef.current.processHands(hands, now, {
              paused: isPausedRef.current,
              aspectRatio,
              mirrored: isMirrored,
              gestures: activeGesturesRef.current,
            });

            pipelineStateRef.current = nextState.pipelineState;

            const prevSnap = lastUiSnapshotRef.current;
            const progressStep =
              nextState.status === 'stabilizing'
                ? Math.round(nextState.stabilityProgress * 20)
                : Math.round(nextState.stabilityProgress);
            const candidateId = nextState.candidateGesture?.id ?? null;
            const confirmedId = nextState.confirmedGesture?.id ?? null;

            const shouldUpdateUi =
              !prevSnap ||
              prevSnap.status !== nextState.status ||
              prevSnap.pipelineState !== nextState.pipelineState ||
              prevSnap.handCount !== nextState.handCount ||
              prevSnap.candidateId !== candidateId ||
              prevSnap.confirmedId !== confirmedId ||
              prevSnap.confirmationId !== nextState.confirmationId ||
              (nextState.status === 'stabilizing' &&
                prevSnap.progressStep !== progressStep) ||
              ((nextState.status === 'unknown' || nextState.status === 'ambiguous') &&
                prevSnap.message !== nextState.message);

            if (shouldUpdateUi) {
              lastUiSnapshotRef.current = {
                status: nextState.status,
                pipelineState: nextState.pipelineState,
                handCount: nextState.handCount,
                candidateId,
                confirmedId,
                confirmationId: nextState.confirmationId,
                progressStep,
                message: nextState.message,
              };
              setRecognition(nextState);
            }

            if (
              nextState.shouldSpeakAndSave &&
              nextState.confirmedGesture &&
              nextState.confirmationId !== lastHandledConfirmationIdRef.current
            ) {
              lastHandledConfirmationIdRef.current = nextState.confirmationId;
              if (nextState.recognitionLatencyMs !== null) {
                setLastLatencyMs(nextState.recognitionLatencyMs);
              }
              const gesture = nextState.confirmedGesture;
              markGestureRecentlyUsed(gesture.id);
              triggerHapticFeedback(hapticsEnabledRef.current, [35, 30, 35]);
              if (gesture.speakable) {
                speakAutoRef.current(gesture.message);
              }
              void addHistoryRecord(
                {
                  gesture_id: gesture.id,
                  gesture_name: gesture.name,
                  gesture_symbol: gesture.symbol,
                  recognized_message: gesture.message,
                  confidence_score: nextState.confidence,
                },
                userIdRef.current,
              ).then((res) => {
                if (res.warning) {
                  setStorageWarning(res.warning);
                  if (userIdRef.current) reportBackendStatusRef.current(false, res.warning);
                } else if (userIdRef.current) {
                  reportBackendStatusRef.current(true, null);
                }
              });
            }
          },
        });
      } catch (err) {
        if (!cancelled) {
          pipelineStateRef.current = 'ERROR';
          setModelStatus('error');
          setModelError(
            err instanceof Error
              ? err.message
              : 'Failed to load MediaPipe Hand Landmarker.',
          );
        }
      }
    }

    void runLoop();

    return () => {
      cancelled = true;
      stopLoop?.();
    };
  }, [cameraStatus, isMirrored, modelRetryNonce, videoRef]);

  const activeGesture = recognition.confirmedGesture;
  const activeConfidencePct = Math.round(recognition.confidence * 100);

  const quickRefGestures = useMemo(
    () =>
      quickRefCategory === 'all'
        ? activeGestures
        : activeGestures.filter((g) => g.category === quickRefCategory),
    [activeGestures, quickRefCategory],
  );

  const handleStartCamera = () => {
    unlockMobileSpeech();
    void startCamera();
  };

  const handleSpeakCurrent = () => {
    if (!activeGesture) return;
    unlockMobileSpeech();
    const res = speak(activeGesture.message, { unmuteIfMuted: true });
    if (!res.spoken && res.reason === 'unsupported') {
      setCapabilityNotice('Text-to-Speech is unavailable in this browser.');
    } else {
      setCapabilityNotice(null);
    }
  };

  const handleTogglePause = () => {
    unlockMobileSpeech();
    setIsPaused((prev) => {
      const next = !prev;
      if (next && canvasRef.current) {
        clearHandLandmarks(canvasRef.current);
      }
      if (!next) {
        stabilizerRef.current.reset();
        lastHandledConfirmationIdRef.current = 0;
        lastUiSnapshotRef.current = null;
        pipelineStateRef.current = 'WAITING_FOR_HAND';
      }
      return next;
    });
  };

  const handleToggleHaptics = () => {
    if (!caps.vibrationSupported) {
      setCapabilityNotice(
        'Vibration feedback is not supported by this browser or device (for example iOS Safari).',
      );
      return;
    }
    const willEnable = !hapticsEnabled;
    toggleHaptics();
    if (willEnable) {
      triggerHapticFeedback(true, 30);
    }
  };

  const handleToggleOrientationLock = async () => {
    const orientApi = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void>; unlock?: () => void })
      | undefined;
    if (!orientApi || typeof orientApi.lock !== 'function') {
      setCapabilityNotice(
        'Screen orientation lock is not supported in this browser. Rotate your device normally.',
      );
      return;
    }
    try {
      const nextLock = isPortrait ? 'landscape' : 'portrait';
      await orientApi.lock(nextLock);
    } catch {
      setCapabilityNotice(
        'Orientation lock is only allowed in fullscreen mode on supported mobile browsers.',
      );
    }
  };

  const handDetectionLabel =
    cameraStatus !== 'active'
      ? 'Inactive'
      : recognition.handCount === 0
        ? 'No Hand Detected'
        : recognition.handCount === 1
          ? '1 Hand Detected'
          : `${recognition.handCount} Hands Detected (Show 1)`;

  const handDetectionTone =
    cameraStatus !== 'active'
      ? 'neutral'
      : recognition.handCount === 1
        ? 'teal'
        : recognition.handCount > 1
          ? 'warning'
          : 'neutral';

  const cameraBadgeTone =
    cameraStatus === 'active'
      ? 'success'
      : cameraStatus === 'denied' || cameraStatus === 'error' || cameraStatus === 'unsupported'
        ? 'danger'
        : cameraStatus === 'requesting'
          ? 'info'
          : 'neutral';

  const activeNotice = storageWarning ?? capabilityNotice ?? fullscreenNotice;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
      {/* Page Header & Privacy Indicator */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Live Gesture Communication
          </h1>
          <p className="gt-text-muted mt-0.5 text-xs text-slate-600 sm:mt-1 sm:text-sm">
            Show a supported hand gesture to display English text, symbol, and spoken
            voice automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cameraStatus === 'active' ? (
            <StatusBadge tone="success" pulse>
              CAMERA ACTIVE • LOCAL ONLY
            </StatusBadge>
          ) : (
            <StatusBadge tone={cameraBadgeTone}>
              Camera: {cameraStatus.toUpperCase()}
            </StatusBadge>
          )}
          <StatusBadge tone={handDetectionTone}>{handDetectionLabel}</StatusBadge>
          <StatusBadge tone="neutral">
            <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
            {orientation === 'portrait' ? 'Portrait' : 'Landscape'}
          </StatusBadge>
          {!isOnline && (
            <StatusBadge tone="warning">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Offline Mode
            </StatusBadge>
          )}
          {user && pendingCount > 0 && (
            <button
              type="button"
              onClick={() => void retrySync()}
              disabled={!isOnline || isSyncing}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              {isSyncing ? 'Syncing...' : `${pendingCount} Queued • Retry`}
            </button>
          )}
        </div>
      </div>

      {/* Warning banners (Insecure origin / Speech unavailable / Storage / Capabilities) */}
      {!caps.isSecureContext && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div>
            <p className="font-bold">Secure HTTPS connection required</p>
            <p className="mt-0.5 text-xs text-rose-900">
              Mobile browsers block camera access over plain HTTP. Access this website
              using HTTPS (or localhost) to enable live recognition.
            </p>
          </div>
        </div>
      )}

      {!speechSupported && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-bold">Text-to-Speech is unavailable in this browser</p>
            <p className="mt-0.5 text-xs text-amber-900">
              Visual text and symbol communication continue working normally. Try Chrome,
              Edge, or Safari for spoken voice output.
            </p>
          </div>
        </div>
      )}

      {activeNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 sm:text-sm"
        >
          <span>{activeNotice}</span>
          <button
            type="button"
            onClick={() => {
              setStorageWarning(null);
              setCapabilityNotice(null);
              clearFullscreenNotice();
            }}
            className="min-h-[36px] shrink-0 px-2 text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Side-by-Side Workspace (Desktop) / Stacked (Mobile) — supports Fullscreen / Expanded */}
      <div
        ref={workspaceRef}
        className={
          isExpandedMode
            ? 'fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-slate-950 p-3 sm:p-5'
            : isFullscreen
              ? 'grid gap-4 overflow-y-auto bg-slate-50 p-4 lg:grid-cols-12'
              : 'grid gap-5 lg:grid-cols-12 lg:gap-6'
        }
      >
        {isExpandedMode && (
          <div className="flex items-center justify-between gap-2 text-white">
            <span className="text-sm font-bold">AI GestureTalk — Expanded View</span>
            <button
              type="button"
              onClick={() => void exitExpanded()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/25"
            >
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
              Exit Expanded
            </button>
          </div>
        )}

        {/* LEFT: Live Camera Preview & Camera Controls */}
        <div className={`space-y-3 sm:space-y-4 ${isExpandedMode ? 'flex-1' : 'lg:col-span-7'}`}>
          <div
            className={`gt-card relative overflow-hidden rounded-3xl border-2 bg-slate-950 shadow-lg transition ${
              cameraStatus === 'active'
                ? 'border-emerald-500/80'
                : 'border-slate-300'
            }`}
          >
            {/* Top floating camera HUD */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3.5 py-2 text-xs text-slate-200 sm:px-4 sm:py-2.5">
              <div className="flex items-center gap-2">
                {cameraStatus === 'active' ? (
                  <span className="inline-flex items-center gap-2 font-bold text-emerald-400">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="gt-live-dot inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </span>
                    LIVE CAMERA ON
                  </span>
                ) : (
                  <span className="font-semibold text-slate-400">CAMERA OFF</span>
                )}
                <span className="text-slate-600">|</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                  <span className="hidden xs:inline">Zero video stored</span>
                  <span className="xs:hidden">Local</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {cameraStatus === 'active' && (
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                    {actualFacingMode === 'environment' ? 'Back Cam' : 'Front Cam'}
                  </span>
                )}
                {modelStatus === 'loading' && (
                  <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 font-semibold text-sky-300">
                    Loading AI...
                  </span>
                )}
                {modelStatus === 'ready' && cameraStatus === 'active' && (
                  <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 font-semibold text-teal-300">
                    MediaPipe Ready
                  </span>
                )}
              </div>
            </div>

            {/* Video & Landmark Canvas — Portrait-optimized on mobile! */}
            <div
              className={`relative w-full bg-slate-900 ${
                isExpandedMode
                  ? 'h-[52dvh] min-h-[260px]'
                  : isPortrait
                    ? 'aspect-[4/5] max-h-[45dvh] sm:aspect-video sm:max-h-none sm:min-h-[340px]'
                    : 'aspect-video min-h-[240px] sm:min-h-[340px]'
              }`}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                aria-label="Live camera preview for hand gesture recognition"
                className={`h-full w-full ${
                  cameraFit === 'contain' ? 'object-contain' : 'object-cover'
                } ${isMirrored ? '-scale-x-100' : ''} ${
                  cameraStatus === 'active' ? 'block' : 'hidden'
                }`}
              />
              <canvas
                ref={canvasRef}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 h-full w-full ${
                  cameraStatus === 'active' ? 'block' : 'hidden'
                }`}
              />

              {/* Paused overlay */}
              {cameraStatus === 'active' && isPaused && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/65 p-6 text-center text-white backdrop-blur-xs">
                  <Pause className="mb-2 h-10 w-10 text-amber-400" aria-hidden="true" />
                  <p className="text-lg font-bold">Recognition Paused</p>
                  <p className="mt-1 text-sm text-slate-300">
                    Camera remains active locally. Tap Resume Recognition when ready.
                  </p>
                </div>
              )}

              {/* Multi-hand warning overlay */}
              {cameraStatus === 'active' &&
                !isPaused &&
                recognition.status === 'multiple_hands' && (
                  <div className="absolute inset-x-3 top-3 rounded-2xl border border-amber-400/50 bg-amber-950/90 px-3.5 py-2.5 text-center text-xs font-semibold text-amber-100 shadow-lg sm:inset-x-4 sm:top-4 sm:text-sm">
                    Multiple hands detected. Please show only one hand at a time.
                  </div>
                )}

              {/* Camera inactive / error / permission states */}
              {cameraStatus !== 'active' && (
                <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-5 text-center text-white sm:min-h-[280px] sm:p-6">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-sky-400 sm:mb-4 sm:h-16 sm:w-16">
                    {cameraStatus === 'denied' || cameraStatus === 'error' ? (
                      <AlertTriangle className="h-7 w-7 text-rose-400 sm:h-8 sm:w-8" aria-hidden="true" />
                    ) : cameraStatus === 'stopped' ? (
                      <CameraOff className="h-7 w-7 text-slate-400 sm:h-8 sm:w-8" aria-hidden="true" />
                    ) : (
                      <Camera className="h-7 w-7 text-sky-400 sm:h-8 sm:w-8" aria-hidden="true" />
                    )}
                  </div>

                  <h2 className="text-base font-bold sm:text-xl">
                    {cameraStatus === 'requesting'
                      ? 'Requesting Camera Permission...'
                      : cameraError?.title ??
                        (cameraStatus === 'stopped'
                          ? 'Camera Stopped'
                          : 'Allow Camera Access')}
                  </h2>

                  <p className="mt-1.5 max-w-md text-xs text-slate-300 sm:mt-2 sm:text-sm">
                    {cameraStatus === 'requesting'
                      ? 'Please tap "Allow" in your browser prompt. Your camera runs strictly inside your device to detect hand gestures.'
                      : cameraError?.description ??
                        'Camera permission is used locally to recognize your hand gestures in real time. No video is ever recorded or uploaded.'}
                  </p>

                  {cameraError?.recoveryTip && (
                    <p className="mt-2.5 max-w-md rounded-xl bg-slate-800/90 px-3.5 py-2 text-xs text-sky-200 sm:mt-3 sm:px-4 sm:py-2.5">
                      Tip: {cameraError.recoveryTip}
                    </p>
                  )}

                  {cameraStatus !== 'unsupported' && cameraStatus !== 'requesting' && (
                    <button
                      type="button"
                      onClick={handleStartCamera}
                      className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-sky-500 sm:mt-5"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      {cameraStatus === 'stopped' ? 'Restart Camera' : 'Allow & Start Camera'}
                    </button>
                  )}
                </div>
              )}

              {/* Model failure overlay */}
              {modelStatus === 'error' && modelError && (
                <div className="absolute inset-x-3 bottom-3 flex flex-col items-start justify-between gap-2.5 rounded-2xl border border-rose-400/50 bg-rose-950/95 p-3.5 text-white sm:inset-x-4 sm:bottom-4 sm:flex-row sm:items-center sm:p-4">
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold">Hand Tracking Model Error</p>
                    <p className="text-rose-200">{modelError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadModelAndStartDetection()}
                    className="min-h-[44px] shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-bold text-rose-950 hover:bg-rose-50"
                  >
                    Retry Model
                  </button>
                </div>
              )}
            </div>

            {/* Smart Scanning & Recognition Status Indicator */}
            <ScanningIndicator
              cameraStatus={cameraStatus}
              modelStatus={modelStatus}
              isPaused={isPaused}
              hasSeenHandOnce={hasSeenHandOnce}
              pipelineState={recognition.pipelineState}
              detectionStatus={recognition.status}
              handCount={recognition.handCount}
              stabilityProgress={recognition.stabilityProgress}
              candidateGesture={recognition.candidateGesture}
              confirmedGesture={recognition.confirmedGesture}
              lastLatencyMs={lastLatencyMs}
              statusMessage={recognition.message}
            />
          </div>

          {/* Camera & Browser Capability Controls — Touch-friendly 48px targets */}
          <div className="gt-card grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 sm:p-3.5">
            {cameraStatus === 'active' ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100 sm:px-4 sm:text-sm"
              >
                <CameraOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartCamera}
                disabled={cameraStatus === 'requesting' || cameraStatus === 'unsupported'}
                className="gt-btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-700 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-sky-800 disabled:opacity-50 sm:px-4 sm:text-sm"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                Start Camera
              </button>
            )}

            <button
              type="button"
              onClick={handleTogglePause}
              disabled={cameraStatus !== 'active'}
              className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 sm:px-4 sm:text-sm"
            >
              {isPaused ? (
                <>
                  <Play className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  Resume Recognition
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  Pause Recognition
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowLandmarks((prev) => !prev)}
              aria-pressed={showLandmarks}
              className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-3.5 sm:text-sm"
            >
              {showLandmarks ? (
                <Eye className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
              ) : (
                <EyeOff className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              )}
              Landmarks
            </button>

            {hasMultipleCameras && (
              <button
                type="button"
                onClick={() => {
                  unlockMobileSpeech();
                  void switchCamera();
                }}
                disabled={cameraStatus !== 'active'}
                className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 sm:px-3.5 sm:text-sm"
              >
                <RefreshCw className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                Switch Camera
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setCameraFit((prev) => (prev === 'cover' ? 'contain' : 'cover'))
              }
              aria-pressed={cameraFit === 'contain'}
              title="Toggle between Fill and Full Frame view"
              className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
            >
              <Smartphone className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              {cameraFit === 'contain' ? 'Full Frame' : 'Fit Fill'}
            </button>

            <button
              type="button"
              onClick={handleToggleHaptics}
              aria-pressed={caps.vibrationSupported && hapticsEnabled}
              title={
                caps.vibrationSupported
                  ? 'Toggle vibration feedback when a gesture is recognized'
                  : 'Vibration not supported on this device/browser'
              }
              className={`gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                caps.vibrationSupported && hapticsEnabled
                  ? 'border-teal-200 bg-teal-50 text-teal-900'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Vibrate className="h-4 w-4 shrink-0" aria-hidden="true" />
              {caps.vibrationSupported
                ? hapticsEnabled
                  ? 'Vibrate On'
                  : 'Vibrate Off'
                : 'No Vibrate'}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-pressed={isFullscreen}
              className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                  Exit Fullscreen
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                  Fullscreen
                </>
              )}
            </button>

            {isFullscreen && caps.orientationLockSupported && (
              <button
                type="button"
                onClick={() => void handleToggleOrientationLock()}
                className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
              >
                Rotate Lock
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: Large Recognized Output, Voice Controls & Quick Reference */}
        <div className={`space-y-4 ${isExpandedMode ? '' : 'lg:col-span-5'}`}>
          {/* Primary Output Card */}
          <section
            aria-label="Recognized communication output"
            className="gt-card flex flex-col justify-between rounded-3xl border border-sky-200 bg-white p-4 shadow-md sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wider text-sky-700 uppercase">
                Recognized Output
              </span>
              <StatusBadge
                tone={
                  recognition.pipelineState === 'GESTURE_RECOGNIZED' ||
                  recognition.status === 'confirmed'
                    ? 'success'
                    : recognition.status === 'unknown' ||
                        recognition.status === 'ambiguous'
                      ? 'warning'
                      : recognition.pipelineState === 'WAITING_FOR_GESTURE_CHANGE' ||
                          recognition.status === 'cooldown'
                        ? 'teal'
                        : 'info'
                }
              >
                {recognition.pipelineState === 'GESTURE_RECOGNIZED' ||
                recognition.status === 'confirmed'
                  ? 'Gesture Recognized!'
                  : recognition.status === 'ambiguous'
                    ? 'Uncertain / Try Again'
                    : recognition.status === 'unknown'
                      ? 'Not Recognized'
                      : recognition.pipelineState === 'WAITING_FOR_GESTURE_CHANGE' ||
                          recognition.status === 'cooldown'
                        ? 'Waiting for Next Gesture'
                        : recognition.pipelineState === 'DETECTING_HAND'
                          ? 'Detecting Hand...'
                          : recognition.status === 'stabilizing'
                            ? 'Analyzing Gesture...'
                            : recognition.status === 'paused'
                              ? 'Paused'
                              : 'Camera Ready'}
              </StatusBadge>
            </div>

            {/* Large Symbol + Gesture Name + Confidence */}
            <div
              role="status"
              aria-live="assertive"
              className="my-3.5 rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-teal-50/70 p-4 text-center sm:my-5 sm:p-6"
            >
              {recognition.status === 'unknown' || recognition.status === 'ambiguous' ? (
                <div className="space-y-2 py-2 sm:py-4">
                  <div className="text-4xl sm:text-5xl" aria-hidden="true">
                    🤔
                  </div>
                  <p className="text-lg font-extrabold text-amber-900 sm:text-2xl">
                    {recognition.status === 'ambiguous'
                      ? recognition.message
                      : 'Gesture Not Recognized – Please Try Again.'}
                  </p>
                  <p className="gt-text-muted text-xs text-slate-600 sm:text-sm">
                    Hold one of the {activeGestures.length} supported gestures clearly inside the frame.
                  </p>
                </div>
              ) : activeGesture ? (
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="text-5xl leading-none sm:text-7xl" aria-hidden="true">
                    {activeGesture.symbol}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-extrabold tracking-wide text-sky-900">
                      {activeGesture.name}
                    </span>
                    <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-900">
                      {activeConfidencePct > 0 ? `${activeConfidencePct}% confidence` : 'Confirmed'}
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
                    &ldquo;{activeGesture.message}&rdquo;
                  </p>
                  <p className="gt-text-muted text-xs font-medium text-slate-600 sm:text-sm">
                    Meaning: {activeGesture.meaning}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 py-3 sm:py-6">
                  <div className="text-4xl sm:text-5xl" aria-hidden="true">
                    👋
                  </div>
                  <p className="text-lg font-bold text-slate-800 sm:text-2xl">
                    Waiting for your hand gesture
                  </p>
                  <p className="gt-text-muted text-xs text-slate-600 sm:text-sm">
                    Hold any supported gesture steadily for about half a second to display
                    and speak your message.
                  </p>
                </div>
              )}
            </div>

            {/* Voice Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleSpeakCurrent}
                disabled={!activeGesture || !speechSupported}
                className="gt-btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                {isSpeaking ? 'Speaking...' : 'Speak'}
              </button>

              <button
                type="button"
                onClick={handleSpeakCurrent}
                disabled={!activeGesture || !speechSupported}
                className="gt-btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Repeat className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Repeat Voice
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-pressed={speechOptions.muted}
                className={`col-span-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition sm:col-span-1 ${
                  speechOptions.muted
                    ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100'
                }`}
              >
                {speechOptions.muted ? (
                  <>
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                    Unmute
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    Mute
                  </>
                )}
              </button>
            </div>

            {/* Auto-Speak Toggle & Voice Settings */}
            <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Automatic Speech on Confirm
                  </span>
                  <span className="gt-text-muted block text-xs text-slate-500">
                    Speaks confirmed messages once without repeating while held
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-label="Automatic speech on confirm"
                  aria-checked={speechOptions.autoSpeak}
                  disabled={!speechSupported}
                  onClick={() => {
                    unlockMobileSpeech();
                    setAutoSpeak(!speechOptions.autoSpeak);
                  }}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition ${
                    speechOptions.autoSpeak ? 'bg-sky-700' : 'bg-slate-300'
                  } disabled:opacity-50`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                      speechOptions.autoSpeak ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowVoiceSettings((prev) => !prev)}
                aria-expanded={showVoiceSettings}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                {showVoiceSettings ? 'Hide Voice Settings' : 'English Voice & Speed Settings'}
              </button>

              {showVoiceSettings && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <div>
                    <label
                      htmlFor="tts-voice-select"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      English Voice ({voices.length} available)
                    </label>
                    <select
                      id="tts-voice-select"
                      value={speechOptions.voiceURI ?? ''}
                      onChange={(e) => setVoiceURI(e.target.value || null)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    >
                      <option value="">Automatic Best English Voice</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="tts-rate-range"
                      className="flex items-center justify-between text-xs font-semibold text-slate-700"
                    >
                      <span>Speaking Speed</span>
                      <span>{speechOptions.rate.toFixed(1)}x</span>
                    </label>
                    <input
                      id="tts-rate-range"
                      type="range"
                      min="0.7"
                      max="1.4"
                      step="0.1"
                      value={speechOptions.rate}
                      onChange={(e) => setRate(Number(e.target.value))}
                      className="mt-1.5 h-6 w-full accent-sky-700"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Recent Communication Strip */}
          {!isExpandedMode && (
            <section className="gt-card rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <History className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  Recent Messages
                </h2>
                <Link
                  to="/history"
                  className="inline-flex min-h-[36px] items-center text-xs font-bold text-sky-700 hover:underline"
                >
                  View All History
                </Link>
              </div>

              {recentMessages.length === 0 ? (
                <p className="gt-text-muted text-xs text-slate-500">
                  Confirmed gestures automatically appear here and save to your history.
                </p>
              ) : (
                <ul className="space-y-2">
                  {recentMessages.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="text-xl" aria-hidden="true">
                          {item.gesture_symbol}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.recognized_message}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.gesture_name} • {Math.round(item.confidence_score * 100)}%
                            {item.sync_status === 'pending' ? ' • Queued' : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          unlockMobileSpeech();
                          speak(item.recognized_message, { unmuteIfMuted: true });
                        }}
                        aria-label={`Speak ${item.recognized_message}`}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-sky-700 hover:bg-sky-50"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Quick Cheat-Sheet Bar of Supported Gestures */}
      <section className="gt-card rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Supported Gesture Quick Reference ({activeGestures.length} Active)
            </h2>
          </div>
          <Link
            to="/gestures"
            className="inline-flex min-h-[36px] items-center text-xs font-bold text-sky-700 hover:underline"
          >
            Explore Full Library &amp; Practice Mode →
          </Link>
        </div>

        <div className="gt-no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setQuickRefCategory('all')}
            className={`min-h-[40px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
              quickRefCategory === 'all'
                ? 'bg-sky-700 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            All ({activeGestures.length})
          </button>
          {CATEGORY_ORDER.map((cat) => {
            const count = activeGestures.filter((g) => g.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setQuickRefCategory(cat)}
                className={`min-h-[40px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                  quickRefCategory === cat
                    ? 'bg-sky-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {CATEGORY_LABELS[cat]} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {quickRefGestures.map((g) => (
            <div
              key={g.id}
              className={`rounded-xl border p-3 text-center transition ${
                activeGesture?.id === g.id
                  ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-200'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="text-2xl" aria-hidden="true">
                {g.symbol}
              </div>
              <div className="mt-1 text-xs font-extrabold text-slate-900">
                {g.shortName}
              </div>
              <div className="gt-text-muted text-[11px] font-medium text-slate-600">
                {g.meaning}
              </div>
              {g.isDynamic && (
                <span className="mt-1 inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                  Motion
                </span>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
