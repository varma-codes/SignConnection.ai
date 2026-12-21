import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Hand,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GestureStabilizer } from '../cv/stabilizer';
import { startAdaptiveFrameLoop } from '../cv/frameLoop';
import { drawHandLandmarks } from '../cv/landmarkRenderer';
import { getActiveGestures } from '../services/gestureRegistry';
import { useCamera } from '../hooks/useCamera';
import {
  detectHandsOnVideoFrame,
  getHandLandmarker,
  preloadHandLandmarker,
} from '../services/mediapipe';
import { useSpeech } from '../context/SpeechContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { triggerHapticFeedback, useScreenOrientation } from '../services/deviceCapabilities';
import type {
  GestureDefinition,
  ModelStatus,
  RecognitionPipelineState,
} from '../types/gesture';
import { GestureIllustration } from './GestureIllustration';
import { StatusBadge } from './StatusBadge';

interface PracticeModalProps {
  gesture: GestureDefinition | null;
  onClose: () => void;
  onLiveVerified?: (gesture: GestureDefinition, confidence: number) => void;
}

function getDisambiguationHint(
  target: GestureDefinition,
  detected: GestureDefinition,
): string {
  if (target.id === 'raised_hand' && detected.id === 'open_palm') {
    return 'Detected OPEN PALM (stationary). Wave side to side to trigger RAISED HAND (Hello)!';
  }
  if (target.id === 'open_palm' && detected.id === 'raised_hand') {
    return 'Detected waving motion (Hello). Hold your hand completely still to trigger OPEN PALM (Stop)!';
  }
  if (target.id === 'l_water' && detected.id === 'index_up') {
    return 'Detected INDEX FINGER UP. Stretch your thumb out sideways to form an L-shape!';
  }
  if (target.id === 'index_up' && detected.id === 'l_water') {
    return 'Detected L-SHAPE. Tuck your thumb gently across your palm for INDEX FINGER UP!';
  }
  if (target.id === 'four_break' && detected.id === 'open_palm') {
    return 'Detected OPEN PALM. Tuck your thumb firmly across the center of your palm for FOUR FINGERS!';
  }
  if (target.id === 'pinky_outside' && detected.id === 'shaka') {
    return 'Detected SHAKA. Tuck your thumb into your palm and keep only your pinky up!';
  }
  if (target.id === 'ily_help' && detected.id === 'horns_alert') {
    return 'Detected TWO-EDGE ALERT (thumb tucked). Stretch your thumb outward for HELP ME!';
  }
  if (target.id === 'horns_alert' && detected.id === 'ily_help') {
    return 'Detected HELP ME (thumb extended). Tuck your thumb across your palm for CALL FOR HELP!';
  }
  if (target.id === 'emergency_sos' && (detected.id === 'open_palm' || detected.id === 'closed_fist')) {
    return `Detected static ${detected.name}. Open and close your hand rapidly twice to trigger EMERGENCY PULSE!`;
  }
  return `Currently seeing ${detected.name}. Adjust your hand position for ${target.name}.`;
}

export function PracticeModal({
  gesture,
  onClose,
  onLiveVerified,
}: PracticeModalProps) {
  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    isMirrored,
    hasMultipleCameras,
    startCamera,
    stopCamera,
    switchCamera,
  } = useCamera({ autoStart: Boolean(gesture) });

  const { speak, unlockMobileSpeech, isSupported: speechSupported } = useSpeech();
  const { hapticsEnabled } = useAccessibility();
  const { isPortrait } = useScreenOrientation();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stabilizerRef = useRef(new GestureStabilizer());

  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle');
  const [modelError, setModelError] = useState<string | null>(null);

  // IMPORTANT: Practice mode MUST NOT auto-speak unless the user explicitly enables this option.
  const [speakPracticeResult, setSpeakPracticeResult] = useState(false);

  const [matchedSuccess, setMatchedSuccess] = useState(false);
  const [successCount, setSuccessCount] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);
  const [confidencePct, setConfidencePct] = useState(0);
  const [stabilityPct, setStabilityPct] = useState(0);
  const [feedbackText, setFeedbackText] = useState(
    'Allow camera access to begin practicing.',
  );
  const [detectedOther, setDetectedOther] = useState<string | null>(null);

  const hapticsEnabledRef = useRef(hapticsEnabled);
  hapticsEnabledRef.current = hapticsEnabled;
  const speakEnabledRef = useRef(speakPracticeResult);
  speakEnabledRef.current = speakPracticeResult;
  const onLiveVerifiedRef = useRef(onLiveVerified);
  onLiveVerifiedRef.current = onLiveVerified;
  const pipelineStateRef = useRef<RecognitionPipelineState>('INITIALIZING');

  useEffect(() => {
    if (gesture) {
      preloadHandLandmarker();
    }
  }, [gesture]);

  useEffect(() => {
    stabilizerRef.current.reset();
    setMatchedSuccess(false);
    setSuccessCount(0);
    setAttemptCount(0);
    setConfidencePct(0);
    setStabilityPct(0);
    setDetectedOther(null);
    setFeedbackText('Allow camera access to begin practicing.');
  }, [gesture?.id]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    }
    if (gesture) {
      document.addEventListener('keydown', onKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [gesture, onClose, stopCamera]);

  useEffect(() => {
    if (!gesture || cameraStatus !== 'active') return;

    let cancelled = false;
    let stopLoop: (() => void) | null = null;

    async function runPracticeLoop() {
      setModelStatus('loading');
      setModelError(null);
      pipelineStateRef.current = 'INITIALIZING';
      try {
        const landmarker = await getHandLandmarker();
        if (cancelled) return;
        setModelStatus('ready');
        pipelineStateRef.current = 'WAITING_FOR_HAND';

        const video = videoRef.current;
        if (!video) return;

        const activePool = getActiveGestures();
        const practicePool = activePool.some((g) => g.id === gesture?.id)
          ? activePool
          : gesture
            ? [...activePool, { ...gesture, active: true, testingStatus: 'verified' as const }]
            : activePool;

        let lastUnknownCounted = false;
        let lastUiKey = '';

        stopLoop = startAdaptiveFrameLoop({
          video,
          isPaused: () => false,
          getPipelineState: () => pipelineStateRef.current,
          onFrame: (now) => {
            if (cancelled) return;
            const canvas = canvasRef.current;
            const result = detectHandsOnVideoFrame(landmarker, video, now);
            const hands = result?.landmarks ?? [];

            if (canvas) {
              drawHandLandmarks(canvas, hands, {
                mirrored: isMirrored,
                videoWidth: video.videoWidth,
                videoHeight: video.videoHeight,
              });
            }

            const aspectRatio = video.videoWidth / Math.max(1, video.videoHeight);
            const stabilized = stabilizerRef.current.processHands(hands, now, {
              aspectRatio,
              mirrored: isMirrored,
              gestures: practicePool,
            });
            pipelineStateRef.current = stabilized.pipelineState;

            const pctProgress = Math.round(stabilized.stabilityProgress * 100);
            const uiKey = `${stabilized.status}:${stabilized.pipelineState}:${stabilized.candidateGesture?.id ?? ''}:${stabilized.confirmedGesture?.id ?? ''}:${Math.round(pctProgress / 5)}:${stabilized.confirmationId}`;
            const uiChanged = uiKey !== lastUiKey;
            if (uiChanged) {
              lastUiKey = uiKey;
              setStabilityPct(pctProgress);
            }

            if (stabilized.status === 'no_hand') {
              lastUnknownCounted = false;
              if (uiChanged) {
                setFeedbackText('Show your hand clearly in front of the camera.');
                setDetectedOther(null);
                setConfidencePct(0);
              }
            } else if (stabilized.status === 'multiple_hands') {
              if (uiChanged) {
                setFeedbackText('Multiple hands detected. Show only one hand.');
                setDetectedOther(null);
              }
            } else if (
              stabilized.status === 'unknown' ||
              stabilized.status === 'ambiguous'
            ) {
              if (!lastUnknownCounted) {
                lastUnknownCounted = true;
                setAttemptCount((c) => c + 1);
              }
              if (uiChanged) {
                setFeedbackText(
                  stabilized.message ||
                    'Gesture not recognized yet — check the guide on the left.',
                );
                setDetectedOther(null);
                setConfidencePct(Math.round(stabilized.confidence * 100));
              }
            } else {
              lastUnknownCounted = false;
              const activeCandidate =
                stabilized.candidateGesture ?? stabilized.confirmedGesture;

              if (activeCandidate && gesture) {
                if (activeCandidate.id === gesture.id) {
                  const pct = Math.round(stabilized.confidence * 100);

                  if (stabilized.shouldSpeakAndSave) {
                    setConfidencePct(pct);
                    setDetectedOther(null);
                    setMatchedSuccess(true);
                    setSuccessCount((c) => c + 1);
                    setAttemptCount((c) => c + 1);
                    setFeedbackText(
                      `Correct! ${gesture.name} recognized (${pct}% confidence).`,
                    );
                    onLiveVerifiedRef.current?.(gesture, stabilized.confidence);
                    triggerHapticFeedback(hapticsEnabledRef.current, 35);
                    if (speakEnabledRef.current) {
                      speak(gesture.message, { unmuteIfMuted: true });
                    }
                  } else if (stabilized.status === 'stabilizing' && uiChanged) {
                    setConfidencePct(pct);
                    setDetectedOther(null);
                    setFeedbackText(
                      `Almost there! Hold ${gesture.shortName} steady (${pctProgress}%)`,
                    );
                  } else if (uiChanged) {
                    setConfidencePct(pct);
                    setDetectedOther(null);
                    setMatchedSuccess(true);
                    setFeedbackText(
                      `Great! ${gesture.name} recognized. Lower your hand or switch pose to try another rep.`,
                    );
                  }
                } else if (uiChanged) {
                  setDetectedOther(activeCandidate.name);
                  setConfidencePct(Math.round(stabilized.confidence * 100));
                  setFeedbackText(getDisambiguationHint(gesture, activeCandidate));
                }
              }
            }
          },
        });
      } catch (err) {
        if (!cancelled) {
          pipelineStateRef.current = 'ERROR';
          setModelStatus('error');
          setModelError(
            err instanceof Error ? err.message : 'Failed to load MediaPipe model.',
          );
        }
      }
    }

    void runPracticeLoop();

    return () => {
      cancelled = true;
      stopLoop?.();
    };
  }, [cameraStatus, gesture, isMirrored, speak, videoRef]);

  if (!gesture) return null;

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  const handleRetry = () => {
    stabilizerRef.current.reset();
    setMatchedSuccess(false);
    setDetectedOther(null);
    setConfidencePct(0);
    setStabilityPct(0);
    setFeedbackText('Ready — perform the gesture in front of the camera.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/70 p-0 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="practice-modal-title"
    >
      <div className="gt-card gt-safe-bottom flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden="true">
              {gesture.symbol}
            </span>
            <div>
              <h2
                id="practice-modal-title"
                className="text-lg font-bold text-slate-900 sm:text-xl"
              >
                Practice Mode: {gesture.name}
              </h2>
              <p className="gt-text-muted text-xs text-slate-600 sm:text-sm">
                Target message: &ldquo;{gesture.message}&rdquo; • Not saved to communication history
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close practice mode"
            className="gt-btn-secondary inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-5 sm:p-6 lg:grid-cols-5">
          {/* Left guide column */}
          <div className="space-y-4 lg:col-span-2">
            <div className="gt-surface-soft flex flex-col items-center rounded-2xl border border-sky-100 bg-sky-50/60 p-4 text-center">
              <GestureIllustration
                gestureId={gesture.id}
                illustrationId={gesture.illustrationId}
                customIllustrationUrl={gesture.customIllustrationUrl}
                symbol={gesture.symbol}
                className="h-28 w-28"
              />
              <p className="mt-2 text-sm font-bold text-slate-900">{gesture.meaning}</p>
              <p className="mt-1 text-xs font-medium text-teal-800">
                {gesture.beginnerInstructions}
              </p>
              <p className="gt-text-muted mt-1.5 text-[11px] text-slate-500">
                {gesture.recognitionLogicSummary}
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">How to Perform</h3>
              <ol className="gt-text-muted list-decimal space-y-1.5 pl-4 text-xs text-slate-600 sm:text-sm">
                {gesture.howToPerform.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            {/* Opt-in Practice Speech Toggle (OFF by default) */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {speakPracticeResult ? (
                    <Volume2 className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  )}
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">
                      Speak Practice Result
                    </span>
                    <span className="gt-text-muted block text-xs text-slate-500">
                      Off by default during practice
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Speak practice result automatically"
                  aria-checked={speakPracticeResult}
                  disabled={!speechSupported}
                  onClick={() => {
                    unlockMobileSpeech();
                    setSpeakPracticeResult((prev) => !prev);
                  }}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition ${
                    speakPracticeResult ? 'bg-sky-700' : 'bg-slate-300'
                  } disabled:opacity-50`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                      speakPracticeResult ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Right live practice camera column */}
          <div className="flex flex-col space-y-4 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {cameraStatus === 'active' ? (
                  <StatusBadge tone="success" pulse>
                    Camera Live • Local
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="neutral">Camera {cameraStatus}</StatusBadge>
                )}
                {modelStatus === 'loading' && (
                  <StatusBadge tone="info">Loading AI Model...</StatusBadge>
                )}
                {successCount > 0 && (
                  <StatusBadge tone="teal">
                    Verified {successCount} {successCount === 1 ? 'time' : 'times'}
                  </StatusBadge>
                )}
                {attemptCount > 0 && (
                  <StatusBadge tone="neutral">Attempts: {attemptCount}</StatusBadge>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="gt-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </button>
                {hasMultipleCameras && cameraStatus === 'active' && (
                  <button
                    type="button"
                    onClick={() => void switchCamera()}
                    className="gt-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Flip Camera
                  </button>
                )}
              </div>
            </div>

            {/* Video viewport */}
            <div
              className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 ${
                isPortrait ? 'aspect-[4/5] max-h-[38dvh] sm:aspect-video sm:max-h-none' : 'aspect-video'
              }`}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${
                  isMirrored ? '-scale-x-100' : ''
                } ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
              />
              <canvas
                ref={canvasRef}
                className={`pointer-events-none absolute inset-0 h-full w-full ${
                  cameraStatus === 'active' ? 'block' : 'hidden'
                }`}
              />

              {cameraStatus !== 'active' && (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-white">
                  <Camera className="mb-3 h-10 w-10 text-sky-400" aria-hidden="true" />
                  <p className="text-base font-bold">
                    {cameraError?.title ?? 'Starting camera for practice...'}
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-300">
                    {cameraError?.recoveryTip ??
                      'Please allow camera access when prompted so AI GestureTalk can check your hand pose.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      unlockMobileSpeech();
                      void startCamera();
                    }}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Start Practice Camera
                  </button>
                </div>
              )}

              {modelError && (
                <div className="absolute inset-x-3 bottom-3 rounded-xl bg-rose-900/90 px-3 py-2 text-xs text-white">
                  {modelError}
                </div>
              )}
            </div>

            {/* Stability bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  matchedSuccess ? 'bg-emerald-500' : 'bg-sky-600'
                }`}
                style={{ width: `${stabilityPct}%` }}
              />
            </div>

            {/* Live Practice Feedback Banner */}
            <div
              role="status"
              aria-live="polite"
              className={`rounded-2xl border p-4 transition ${
                matchedSuccess
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : detectedOther
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {matchedSuccess ? (
                    <CheckCircle2
                      className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Hand
                      className="mt-0.5 h-6 w-6 shrink-0 text-sky-700"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="text-sm font-bold sm:text-base">{feedbackText}</p>
                    {confidencePct > 0 && (
                      <p className="mt-0.5 text-xs opacity-80">
                        Live confidence: {confidencePct}%
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="gt-btn-secondary min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                Done Practicing
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
