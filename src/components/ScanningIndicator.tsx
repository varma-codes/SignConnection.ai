import React from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Hand,
  Loader2,
  PauseCircle,
  Scan,
  Sparkles,
} from 'lucide-react';
import type {
  CameraStatus,
  DetectionStatus,
  GestureDefinition,
  ModelStatus,
  RecognitionPipelineState,
} from '../types/gesture';

export interface ScanningIndicatorProps {
  cameraStatus: CameraStatus;
  modelStatus: ModelStatus;
  isPaused: boolean;
  hasSeenHandOnce: boolean;
  pipelineState: RecognitionPipelineState;
  detectionStatus: DetectionStatus;
  handCount: number;
  stabilityProgress: number;
  candidateGesture: GestureDefinition | null;
  confirmedGesture: GestureDefinition | null;
  lastLatencyMs: number | null;
  statusMessage: string;
}

type IndicatorTheme = {
  container: string;
  badge: string;
  title: string;
  subtitle: string;
  showScanBar?: boolean;
  showProgressBar?: boolean;
  progressColor?: string;
  popAnimation?: boolean;
};

export const ScanningIndicator = React.memo(function ScanningIndicator({
  cameraStatus,
  modelStatus,
  isPaused,
  hasSeenHandOnce,
  pipelineState,
  detectionStatus,
  handCount,
  stabilityProgress,
  candidateGesture,
  confirmedGesture,
  lastLatencyMs,
  statusMessage,
}: ScanningIndicatorProps) {
  let icon: React.ReactNode;
  let title: string;
  let subtitle: string;
  let badgeText: string;
  let theme: IndicatorTheme;

  if (
    cameraStatus === 'denied' ||
    cameraStatus === 'unavailable' ||
    cameraStatus === 'unsupported' ||
    cameraStatus === 'error' ||
    modelStatus === 'error'
  ) {
    icon = <AlertCircle className="h-5 w-5 text-rose-400" aria-hidden="true" />;
    title = 'Recognition Error';
    subtitle = 'Check camera permission or tracking model status to continue.';
    badgeText = 'ERROR';
    theme = {
      container: 'border-rose-500/40 bg-rose-950/80 text-rose-50',
      badge: 'bg-rose-500/20 text-rose-200',
      title: 'text-rose-100',
      subtitle: 'text-rose-200/90',
    };
  } else if (cameraStatus === 'requesting' || (cameraStatus === 'active' && modelStatus === 'loading')) {
    icon = <Loader2 className="h-5 w-5 animate-spin text-sky-400" aria-hidden="true" />;
    title = 'Initializing Camera & AI...';
    subtitle =
      cameraStatus === 'requesting'
        ? 'Waiting for camera permission...'
        : 'Preparing local MediaPipe Hand Landmarker...';
    badgeText = 'INITIALIZING';
    theme = {
      container: 'border-sky-500/35 bg-slate-900 text-slate-100',
      badge: 'bg-sky-500/20 text-sky-300',
      title: 'text-white',
      subtitle: 'text-slate-300',
      showScanBar: true,
    };
  } else if (cameraStatus !== 'active') {
    icon = <Camera className="h-5 w-5 text-slate-400" aria-hidden="true" />;
    title = 'Camera Off';
    subtitle = 'Start the camera to activate fast local hand recognition.';
    badgeText = 'IDLE';
    theme = {
      container: 'border-slate-700 bg-slate-900 text-slate-200',
      badge: 'bg-slate-800 text-slate-300',
      title: 'text-slate-100',
      subtitle: 'text-slate-400',
    };
  } else if (isPaused) {
    icon = <PauseCircle className="h-5 w-5 text-amber-400" aria-hidden="true" />;
    title = 'Recognition Paused';
    subtitle = 'Camera preview active locally. Resume recognition when ready.';
    badgeText = 'PAUSED';
    theme = {
      container: 'border-amber-500/40 bg-slate-900 text-amber-50',
      badge: 'bg-amber-500/20 text-amber-300',
      title: 'text-amber-100',
      subtitle: 'text-amber-200/80',
    };
  } else if (
    pipelineState === 'GESTURE_RECOGNIZED' &&
    confirmedGesture
  ) {
    icon = <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />;
    title = 'Gesture Recognized!';
    subtitle = `${confirmedGesture.symbol} ${confirmedGesture.name} — "${confirmedGesture.message}"`;
    badgeText = lastLatencyMs !== null ? `RECOGNIZED • ${(lastLatencyMs / 1000).toFixed(2)}s` : 'RECOGNIZED';
    theme = {
      container: 'border-emerald-400/70 bg-emerald-950/90 text-emerald-50',
      badge: 'bg-emerald-500/25 text-emerald-200',
      title: 'text-emerald-200',
      subtitle: 'text-emerald-50',
      popAnimation: true,
      showProgressBar: true,
      progressColor: 'bg-emerald-400',
    };
  } else if (pipelineState === 'WAITING_FOR_GESTURE_CHANGE') {
    icon = <Clock className="h-5 w-5 text-teal-400" aria-hidden="true" />;
    title = 'Gesture Already Recognized – Waiting for Next Gesture';
    subtitle = confirmedGesture
      ? `Holding ${confirmedGesture.shortName} — change hand pose or lower hand for the next message.`
      : 'Waiting for your hand to change or reset.';
    badgeText = 'WAITING FOR CHANGE';
    theme = {
      container: 'border-teal-500/45 bg-slate-900 text-teal-50',
      badge: 'bg-teal-500/20 text-teal-300',
      title: 'text-teal-200',
      subtitle: 'text-slate-300',
      showProgressBar: true,
      progressColor: 'bg-teal-400',
    };
  } else if (detectionStatus === 'unknown' || detectionStatus === 'ambiguous') {
    icon = <AlertCircle className="h-5 w-5 text-amber-400" aria-hidden="true" />;
    title = 'Gesture Not Recognized – Please Try Again.';
    subtitle =
      detectionStatus === 'ambiguous'
        ? statusMessage
        : 'Hold a supported gesture clearly inside the frame.';
    badgeText = 'TRY AGAIN';
    theme = {
      container: 'border-amber-500/50 bg-amber-950/75 text-amber-50',
      badge: 'bg-amber-500/25 text-amber-200',
      title: 'text-amber-200',
      subtitle: 'text-amber-100/90',
    };
  } else if (
    pipelineState === 'ANALYZING_GESTURE' ||
    pipelineState === 'VALIDATING_GESTURE' ||
    pipelineState === 'READY_FOR_NEXT_GESTURE'
  ) {
    icon = <Sparkles className="h-5 w-5 text-sky-400" aria-hidden="true" />;
    title = 'Analyzing Gesture...';
    subtitle = candidateGesture
      ? `Confirming ${candidateGesture.shortName} (${Math.round(stabilityProgress * 100)}%)`
      : pipelineState === 'READY_FOR_NEXT_GESTURE'
        ? 'Ready for next gesture — reading hand pose...'
        : 'Evaluating hand landmarks and stability...';
    badgeText =
      pipelineState === 'VALIDATING_GESTURE'
        ? `VALIDATING ${Math.round(stabilityProgress * 100)}%`
        : 'ANALYZING';
    theme = {
      container: 'border-sky-400/55 bg-slate-900 text-slate-100',
      badge: 'bg-sky-500/20 text-sky-300',
      title: 'text-sky-200',
      subtitle: 'text-slate-300',
      showProgressBar: true,
      progressColor: 'bg-sky-400',
    };
  } else if (pipelineState === 'DETECTING_HAND' || handCount > 0) {
    icon = <Scan className="h-5 w-5 text-cyan-400" aria-hidden="true" />;
    title = 'Detecting Hand...';
    subtitle =
      handCount > 1
        ? 'Multiple hands visible — please show one hand at a time.'
        : 'Hand spotted — locking onto 21 landmarks...';
    badgeText = 'SCANNING';
    theme = {
      container: 'border-cyan-500/50 bg-slate-900 text-slate-100',
      badge: 'bg-cyan-500/20 text-cyan-300',
      title: 'text-cyan-200',
      subtitle: 'text-slate-300',
      showScanBar: true,
    };
  } else if (!hasSeenHandOnce) {
    // State 1 – Camera Ready
    icon = <Camera className="h-5 w-5 text-emerald-400" aria-hidden="true" />;
    title = 'Camera Ready';
    subtitle = 'Camera is active and ready. Show a hand gesture in view.';
    badgeText = 'READY';
    theme = {
      container: 'border-emerald-500/40 bg-slate-900 text-slate-100',
      badge: 'bg-emerald-500/20 text-emerald-300',
      title: 'text-emerald-300',
      subtitle: 'text-slate-300',
    };
  } else {
    // State 6 – No Hand Detected
    icon = <Hand className="h-5 w-5 text-slate-300" aria-hidden="true" />;
    title = 'Show Your Hand to Continue';
    subtitle = 'No hand detected — bring one hand clearly into the camera frame.';
    badgeText = 'NO HAND';
    theme = {
      container: 'border-slate-700 bg-slate-900 text-slate-100',
      badge: 'bg-slate-800 text-slate-300',
      title: 'text-white',
      subtitle: 'text-slate-300',
    };
  }

  const progressWidth =
    pipelineState === 'GESTURE_RECOGNIZED' || pipelineState === 'WAITING_FOR_GESTURE_CHANGE'
      ? 100
      : Math.max(8, Math.round(stabilityProgress * 100));

  return (
    <div
      data-testid="scanning-indicator"
      data-pipeline-state={pipelineState}
      className={`relative overflow-hidden border-t px-4 py-3 text-xs transition-colors sm:text-sm ${theme.container} ${
        theme.popAnimation ? 'gt-recognized-pop' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0">{icon}</span>
          <div className="min-w-0">
            <p className={`truncate font-bold ${theme.title}`}>{title}</p>
            <p className={`truncate text-xs ${theme.subtitle}`}>{subtitle}</p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide ${theme.badge}`}
        >
          {badgeText}
        </span>
      </div>

      {theme.showScanBar && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div className="gt-scan-bar h-full w-1/3 rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-teal-400" />
        </div>
      )}

      {theme.showProgressBar && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-150 ${theme.progressColor ?? 'bg-sky-400'}`}
            style={{ width: `${progressWidth}%` }}
          />
        </div>
      )}
    </div>
  );
});
