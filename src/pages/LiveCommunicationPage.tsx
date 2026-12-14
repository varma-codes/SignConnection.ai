import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Eye,
  EyeOff,
  History,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  ShieldCheck,
  SlidersHorizontal,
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
import { useAuth } from '../context/AuthContext';
import { useSpeech } from '../context/SpeechContext';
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
  } = useSpeech();

  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    isMirrored,
    hasMultipleCameras,
    startCamera,
    stopCamera,
    switchCamera,
  } = useCamera({ autoStart: true });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stabilizerRef = useRef(new GestureStabilizer());

  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle');
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelRetryNonce, setModelRetryNonce] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [recognition, setRecognition] =
    useState<StabilizedRecognitionState>(INITIAL_RECOGNITION);
  const [recentMessages, setRecentMessages] = useState<CommunicationHistoryRecord[]>([]);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [activeGestures, setActiveGestures] = useState<GestureDefinition[]>(() =>
    getActiveGestures(),
  );
  const [quickRefCategory, setQuickRefCategory] = useState<'all' | GestureCategory>(
    'basic',
  );
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [hasSeenHandOnce, setHasSeenHandOnce] = useState(false);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const showLandmarksRef = useRef(showLandmarks);
  showLandmarksRef.current = showLandmarks;
  const speakAutoRef = useRef(speakAuto);
  speakAutoRef.current = speakAuto;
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
    // Warm up MediaPipe WASM + HandLandmarker immediately while camera starts
    preloadHandLandmarker();
  }, []);

  const refreshRecent = useCallback(async () => {
    const { records, warning } = await listHistory(user?.id ?? null);
    setRecentMessages(records.slice(0, 5));
    if (warning) setStorageWarning(warning);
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

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadModelAndStartDetection = useCallback(() => {
    setModelError(null);
    setModelRetryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (cameraStatus !== 'active') {
      if (canvasRef.current) {
        clearHandLandmarks(canvasRef.current);
      }
      if (cameraStatus === 'stopped') {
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
                if (res.warning) setStorageWarning(res.warning);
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

  const handleSpeakCurrent = () => {
    if (!activeGesture) return;
    const res = speak(activeGesture.message, { unmuteIfMuted: true });
    if (!res.spoken && res.reason === 'unsupported') {
      setSpeechNotice('Speech synthesis is unavailable in this browser.');
    } else {
      setSpeechNotice(null);
    }
  };

  const handleTogglePause = () => {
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

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Page Header & Privacy Indicator */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Live Gesture Communication
          </h1>
          <p className="gt-text-muted mt-1 text-sm text-slate-600">
            Show a supported hand gesture to display large English text, symbol, and
            spoken voice automatically.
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
          {isOffline && (
            <StatusBadge tone="warning">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Offline Mode
            </StatusBadge>
          )}
        </div>
      </div>

      {/* Warning banners (Speech unavailable / Offline / Storage fallback) */}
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

      {(storageWarning || speechNotice) && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <span>{storageWarning ?? speechNotice}</span>
          <button
            type="button"
            onClick={() => {
              setStorageWarning(null);
              setSpeechNotice(null);
            }}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Side-by-Side Workspace (Desktop) / Stacked (Mobile) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Live Camera Preview & Camera Controls */}
        <div className="space-y-4 lg:col-span-7">
          <div
            className={`gt-card relative overflow-hidden rounded-3xl border-2 bg-slate-950 shadow-lg transition ${
              cameraStatus === 'active'
                ? 'border-emerald-500/80'
                : 'border-slate-300'
            }`}
          >
            {/* Top floating camera HUD */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-4 py-2.5 text-xs text-slate-200">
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
                <span className="text-slate-500">|</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                  Zero video stored
                </span>
              </div>

              <div className="flex items-center gap-2">
                {modelStatus === 'loading' && (
                  <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 font-semibold text-sky-300">
                    Loading AI Landmarker...
                  </span>
                )}
                {modelStatus === 'ready' && cameraStatus === 'active' && (
                  <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 font-semibold text-teal-300">
                    MediaPipe Ready
                  </span>
                )}
              </div>
            </div>

            {/* Video & Landmark Canvas */}
            <div className="relative aspect-video w-full bg-slate-900 sm:min-h-[340px]">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                aria-label="Live camera preview for hand gesture recognition"
                className={`h-full w-full object-cover ${
                  isMirrored ? '-scale-x-100' : ''
                } ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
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
                    Camera remains active locally. Click Resume Recognition when ready.
                  </p>
                </div>
              )}

              {/* Multi-hand warning overlay */}
              {cameraStatus === 'active' &&
                !isPaused &&
                recognition.status === 'multiple_hands' && (
                  <div className="absolute inset-x-4 top-4 rounded-2xl border border-amber-400/50 bg-amber-950/90 px-4 py-3 text-center text-sm font-semibold text-amber-100 shadow-lg">
                    Multiple hands detected. Please show only one hand at a time.
                  </div>
                )}

              {/* Camera inactive / error / permission states */}
              {cameraStatus !== 'active' && (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center p-6 text-center text-white">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800 text-sky-400">
                    {cameraStatus === 'denied' || cameraStatus === 'error' ? (
                      <AlertTriangle className="h-8 w-8 text-rose-400" aria-hidden="true" />
                    ) : cameraStatus === 'stopped' ? (
                      <CameraOff className="h-8 w-8 text-slate-400" aria-hidden="true" />
                    ) : (
                      <Camera className="h-8 w-8 text-sky-400" aria-hidden="true" />
                    )}
                  </div>

                  <h2 className="text-lg font-bold sm:text-xl">
                    {cameraStatus === 'requesting'
                      ? 'Requesting Camera Permission...'
                      : cameraError?.title ??
                        (cameraStatus === 'stopped'
                          ? 'Camera Stopped'
                          : 'Ready to Start Camera')}
                  </h2>

                  <p className="mt-2 max-w-md text-sm text-slate-300">
                    {cameraStatus === 'requesting'
                      ? 'Please choose "Allow" in your browser prompt. Your camera starts automatically as soon as permission is granted.'
                      : cameraError?.description ??
                        'Start your camera to begin real-time hand gesture recognition locally.'}
                  </p>

                  {cameraError?.recoveryTip && (
                    <p className="mt-3 max-w-md rounded-xl bg-slate-800/90 px-4 py-2.5 text-xs text-sky-200">
                      Tip: {cameraError.recoveryTip}
                    </p>
                  )}

                  {cameraStatus !== 'unsupported' && cameraStatus !== 'requesting' && (
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-sky-500"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      {cameraStatus === 'stopped' ? 'Restart Camera' : 'Allow & Start Camera'}
                    </button>
                  )}
                </div>
              )}

              {/* Model failure overlay */}
              {modelStatus === 'error' && modelError && (
                <div className="absolute inset-x-4 bottom-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-400/50 bg-rose-950/95 p-4 text-white sm:flex-row sm:items-center">
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold">Hand Tracking Model Error</p>
                    <p className="text-rose-200">{modelError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadModelAndStartDetection()}
                    className="min-h-[40px] shrink-0 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-rose-950 hover:bg-rose-50"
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

          {/* Camera & Detection Controls */}
          <div className="gt-card flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
            {cameraStatus === 'active' ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-800 transition hover:bg-rose-100"
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startCamera()}
                disabled={cameraStatus === 'requesting' || cameraStatus === 'unsupported'}
                className="gt-btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-800 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Start Camera
              </button>
            )}

            <button
              type="button"
              onClick={handleTogglePause}
              disabled={cameraStatus !== 'active'}
              className="gt-btn-secondary inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
            >
              {isPaused ? (
                <>
                  <Play className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Resume Recognition
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  Pause Recognition
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowLandmarks((prev) => !prev)}
              aria-pressed={showLandmarks}
              className="gt-btn-secondary inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {showLandmarks ? (
                <Eye className="h-4 w-4 text-sky-700" aria-hidden="true" />
              ) : (
                <EyeOff className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
              Landmarks
            </button>

            {hasMultipleCameras && (
              <button
                type="button"
                onClick={() => void switchCamera()}
                disabled={cameraStatus !== 'active'}
                className="gt-btn-secondary inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Switch Camera
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: Large Recognized Output, Voice Controls & Quick Reference */}
        <div className="space-y-4 lg:col-span-5">
          {/* Primary Output Card */}
          <section
            aria-label="Recognized communication output"
            className="gt-card flex flex-col justify-between rounded-3xl border border-sky-200 bg-white p-6 shadow-md"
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
              className="my-5 rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-teal-50/70 p-6 text-center"
            >
              {recognition.status === 'unknown' || recognition.status === 'ambiguous' ? (
                <div className="space-y-2 py-4">
                  <div className="text-5xl" aria-hidden="true">
                    🤔
                  </div>
                  <p className="text-xl font-extrabold text-amber-900 sm:text-2xl">
                    {recognition.status === 'ambiguous'
                      ? recognition.message
                      : 'Gesture Not Recognized – Please Try Again.'}
                  </p>
                  <p className="gt-text-muted text-sm text-slate-600">
                    Hold one of the {activeGestures.length} supported gestures clearly inside the frame.
                  </p>
                </div>
              ) : activeGesture ? (
                <div className="space-y-3">
                  <div className="text-6xl leading-none sm:text-7xl" aria-hidden="true">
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
                  <p className="gt-text-muted text-sm font-medium text-slate-600">
                    Meaning: {activeGesture.meaning}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 py-6">
                  <div className="text-5xl" aria-hidden="true">
                    👋
                  </div>
                  <p className="text-xl font-bold text-slate-800 sm:text-2xl">
                    Waiting for your hand gesture
                  </p>
                  <p className="gt-text-muted text-sm text-slate-600">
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
                  onClick={() => setAutoSpeak(!speechOptions.autoSpeak)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
                    speechOptions.autoSpeak ? 'bg-sky-700' : 'bg-slate-300'
                  } disabled:opacity-50`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      speechOptions.autoSpeak ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowVoiceSettings((prev) => !prev)}
                aria-expanded={showVoiceSettings}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline"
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
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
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
                      className="mt-1 w-full accent-sky-700"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Recent Communication Strip */}
          <section className="gt-card rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <History className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Recent Messages
              </h2>
              <Link
                to="/history"
                className="text-xs font-bold text-sky-700 hover:underline"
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
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        speak(item.recognized_message, { unmuteIfMuted: true })
                      }
                      aria-label={`Speak ${item.recognized_message}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-700 hover:bg-sky-50"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Quick Cheat-Sheet Bar of Supported Gestures */}
      <section className="gt-card rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Supported Gesture Quick Reference ({activeGestures.length} Active)
            </h2>
          </div>
          <Link
            to="/gestures"
            className="text-xs font-bold text-sky-700 hover:underline"
          >
            Explore Full Library &amp; Practice Mode →
          </Link>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setQuickRefCategory('all')}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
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
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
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

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
          {quickRefGestures.map((g) => (
            <div
              key={g.id}
              className={`rounded-xl border p-2.5 text-center transition ${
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
