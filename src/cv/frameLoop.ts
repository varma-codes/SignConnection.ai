import type { RecognitionPipelineState } from '../types/gesture';

export interface AdaptiveLoopOptions {
  video: HTMLVideoElement;
  isPaused: () => boolean;
  getPipelineState: () => RecognitionPipelineState;
  onFrame: (nowMs: number) => void;
}

/**
 * Computes an adaptive minimum frame interval (ms) so active gesture analysis
 * runs at responsive real-time cadence (~25-30 Hz on capable hardware, gracefully
 * pacing down on slower CPUs) while idle or holding states throttle to ~12-15 Hz
 * to reduce CPU load, battery drain, and device heat.
 */
export function computeAdaptiveIntervalMs(
  pipelineState: RecognitionPipelineState,
  smoothedInferenceMs: number,
): number {
  const isLowDutyState =
    pipelineState === 'WAITING_FOR_HAND' ||
    pipelineState === 'WAITING_FOR_GESTURE_CHANGE';

  const baseFloor = isLowDutyState ? 68 : 30;
  const cpuGuard = smoothedInferenceMs * (isLowDutyState ? 1.6 : 1.25);
  return Math.min(180, Math.max(baseFloor, cpuGuard));
}

/**
 * Schedules deduplicated, non-overlapping video frame processing:
 * - Processes only when video.currentTime advances (or synthetic streams at capped rate)
 * - Skips backgrounded tabs and paused state
 * - Drops intermediate stale frames if inference takes longer than one frame interval
 */
export function startAdaptiveFrameLoop(options: AdaptiveLoopOptions): () => void {
  const { video, isPaused, getPipelineState, onFrame } = options;

  let cancelled = false;
  let rafId = 0;
  let inFlight = false;
  let lastVideoTime = -1;
  let lastProcessedMs = 0;
  let smoothedInferenceMs = 12;

  const tick = () => {
    if (cancelled) return;

    const hidden = typeof document !== 'undefined' && document.hidden;
    if (
      !hidden &&
      !isPaused() &&
      !inFlight &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      const now = performance.now();
      const videoTime = video.currentTime;
      const isNewFrame =
        videoTime > 0 ? videoTime !== lastVideoTime : now - lastProcessedMs >= 60;

      if (isNewFrame) {
        const minInterval = computeAdaptiveIntervalMs(
          getPipelineState(),
          smoothedInferenceMs,
        );
        if (now - lastProcessedMs >= minInterval) {
          inFlight = true;
          const t0 = performance.now();
          try {
            onFrame(now);
          } finally {
            const elapsed = performance.now() - t0;
            smoothedInferenceMs = smoothedInferenceMs * 0.7 + elapsed * 0.3;
            lastVideoTime = videoTime;
            lastProcessedMs = now;
            inFlight = false;
          }
        }
      }
    }

    if (!cancelled) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  rafId = window.requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
    }
  };
}
