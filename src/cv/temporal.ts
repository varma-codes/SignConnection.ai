import type { LandmarkPoint, TemporalWaveMetrics } from '../types/gesture';
import { LANDMARK, clamp01 } from './geometry';

interface MotionSample {
  timestampMs: number;
  /** Aspect-corrected horizontal center of the hand (middle MCP + wrist midpoint) */
  x: number;
  y: number;
  palmSize: number;
}

const DEFAULT_WINDOW_MS = 1250;
const STATIONARY_MIN_DURATION_MS = 420;
const DIRECTION_NOISE_THRESHOLD = 0.045; // normalized by palmSize

/**
 * Tracks recent hand motion in palm-size normalized units so waving (Raised Hand -> Hello)
 * and stationary palms (Open Palm -> Stop / Wait) are cleanly separated regardless of camera distance.
 */
export class TemporalMotionTracker {
  private samples: MotionSample[] = [];
  private readonly windowMs: number;

  constructor(windowMs = DEFAULT_WINDOW_MS) {
    this.windowMs = windowMs;
  }

  reset(): void {
    this.samples = [];
  }

  push(
    landmarks: LandmarkPoint[],
    palmSize: number,
    timestampMs: number,
    aspectRatio = 1,
  ): TemporalWaveMetrics {
    const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
    const wrist = landmarks[LANDMARK.WRIST];
    const middleMcp = landmarks[LANDMARK.MIDDLE_MCP];
    const centerX = ((wrist.x + middleMcp.x) * 0.5) * safeAspect;
    const centerY = (wrist.y + middleMcp.y) * 0.5;

    this.samples.push({
      timestampMs,
      x: centerX,
      y: centerY,
      palmSize: Math.max(palmSize, 1e-4),
    });

    const cutoff = timestampMs - this.windowMs;
    while (this.samples.length > 0 && this.samples[0].timestampMs < cutoff) {
      this.samples.shift();
    }

    return this.analyze();
  }

  analyze(): TemporalWaveMetrics {
    const count = this.samples.length;
    if (count < 2) {
      return {
        sampleCount: count,
        windowDurationMs: 0,
        peakToPeakX: 0,
        cumulativeTravelX: 0,
        directionReversals: 0,
        meanSpeed: 0,
        isStationary: false,
        isWaving: false,
        waveScore: 0,
        stationaryScore: 0,
      };
    }

    const first = this.samples[0];
    const last = this.samples[count - 1];
    const windowDurationMs = Math.max(1, last.timestampMs - first.timestampMs);

    const meanPalm =
      this.samples.reduce((sum, s) => sum + s.palmSize, 0) / count;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let cumulativeTravelX = 0;
    let totalDistance = 0;

    let lastDir = 0;
    let accumSincePivot = 0;
    let directionReversals = 0;

    for (let i = 0; i < count; i++) {
      const s = this.samples[i];
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.y > maxY) maxY = s.y;

      if (i > 0) {
        const prev = this.samples[i - 1];
        const dxNorm = (s.x - prev.x) / meanPalm;
        const dyNorm = (s.y - prev.y) / meanPalm;
        cumulativeTravelX += Math.abs(dxNorm);
        totalDistance += Math.hypot(dxNorm, dyNorm);

        accumSincePivot += dxNorm;
        if (Math.abs(accumSincePivot) >= DIRECTION_NOISE_THRESHOLD) {
          const dir = accumSincePivot > 0 ? 1 : -1;
          if (lastDir !== 0 && dir !== lastDir) {
            directionReversals += 1;
          }
          lastDir = dir;
          accumSincePivot = 0;
        }
      }
    }

    const peakToPeakX = (maxX - minX) / meanPalm;
    const peakToPeakY = (maxY - minY) / meanPalm;
    const totalDisp = Math.hypot(peakToPeakX, peakToPeakY);
    const durationSec = windowDurationMs / 1000;
    const meanSpeed = totalDistance / Math.max(durationSec, 0.05);

    // Waving criteria: deliberate lateral oscillation (>= 1 clear reversal, strong horizontal travel)
    const amplitudeScore = clamp01((peakToPeakX - 0.16) / (0.48 - 0.16));
    const travelScore = clamp01((cumulativeTravelX - 0.40) / (1.05 - 0.40));
    const reversalScore = clamp01(directionReversals / 2);

    const waveScore = clamp01(
      0.32 * amplitudeScore + 0.34 * travelScore + 0.34 * reversalScore,
    );

    const isWaving =
      count >= 5 &&
      directionReversals >= 1 &&
      peakToPeakX >= 0.24 &&
      cumulativeTravelX >= 0.52 &&
      waveScore >= 0.56;

    // Stationary criteria: held calmly with very small drift over >= 420ms
    const driftPenalty = clamp01(1 - (totalDisp - 0.06) / (0.28 - 0.06));
    const speedPenalty = clamp01(1 - (meanSpeed - 0.15) / (0.85 - 0.15));
    const durationGate = clamp01(windowDurationMs / STATIONARY_MIN_DURATION_MS);

    const stationaryScore = clamp01(
      durationGate * (0.6 * driftPenalty + 0.4 * speedPenalty),
    );

    const isStationary =
      !isWaving &&
      windowDurationMs >= STATIONARY_MIN_DURATION_MS &&
      totalDisp <= 0.24 &&
      meanSpeed <= 0.68 &&
      stationaryScore >= 0.62;

    return {
      sampleCount: count,
      windowDurationMs,
      peakToPeakX,
      cumulativeTravelX,
      directionReversals,
      meanSpeed,
      isStationary,
      isWaving,
      waveScore,
      stationaryScore,
    };
  }
}
