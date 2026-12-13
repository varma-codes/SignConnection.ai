import type { FingerAnalysis, LandmarkPoint, TemporalWaveMetrics } from '../types/gesture';
import { LANDMARK, clamp01, extractFingerAnalysis } from './geometry';

interface MotionSample {
  timestampMs: number;
  x: number;
  y: number;
  palmSize: number;
  isOpenHand: boolean;
  isClosedFist: boolean;
  indexExt: number;
  mrpFolded: boolean;
  indexTipX: number;
  indexTipY: number;
  palmSign: number;
  extendedCount: number;
}

const DEFAULT_WINDOW_MS = 2200;
const WAVE_WINDOW_MS = 1250;
const STATIONARY_MIN_DURATION_MS = 420;
const DIRECTION_NOISE_THRESHOLD = 0.045; // normalized by palmSize

type FlipState = 'idle' | 'armed' | 'crossing';

/**
 * Tracks multi-frame hand motion in palm-size normalized units and millisecond timestamps
 * (frame-rate independent) to classify dynamic gestures (wave, swipes, palm push,
 * open-close emergency pulse, index beckon, circular point, and palm flip) while keeping
 * stationary static poses cleanly isolated.
 */
export class TemporalMotionTracker {
  private samples: MotionSample[] = [];
  private readonly windowMs: number;

  // Palm-flip zero-crossing state machine (adapted from GESTURE-FX palmSign method)
  private flipState: FlipState = 'idle';
  private flipArmStartMs: number | null = null;
  private flipArmedSign = 0;
  private flipCrossStartMs = 0;
  private palmFlipHoldUntilMs = 0;
  private palmFlipScoreHeld = 0;

  constructor(windowMs = DEFAULT_WINDOW_MS) {
    this.windowMs = windowMs;
  }

  reset(): void {
    this.samples = [];
    this.flipState = 'idle';
    this.flipArmStartMs = null;
    this.flipArmedSign = 0;
    this.flipCrossStartMs = 0;
    this.palmFlipHoldUntilMs = 0;
    this.palmFlipScoreHeld = 0;
  }

  push(
    landmarks: LandmarkPoint[],
    palmSize: number,
    timestampMs: number,
    aspectRatio = 1,
    precomputedFeatures?: FingerAnalysis,
    mirrored = false,
  ): TemporalWaveMetrics {
    const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
    const features =
      precomputedFeatures ??
      extractFingerAnalysis(landmarks, safeAspect, mirrored).features;

    const wrist = landmarks[LANDMARK.WRIST];
    const middleMcp = landmarks[LANDMARK.MIDDLE_MCP];
    const centerX = ((wrist.x + middleMcp.x) * 0.5) * safeAspect;
    const centerY = (wrist.y + middleMcp.y) * 0.5;

    const fourExtMin = Math.min(
      features.index,
      features.middle,
      features.ring,
      features.pinky,
    );
    const fourMax = Math.max(
      features.index,
      features.middle,
      features.ring,
      features.pinky,
    );
    const extendedCount = [
      features.index,
      features.middle,
      features.ring,
      features.pinky,
    ].filter((v) => v >= 0.5).length;

    const mrpFolded =
      features.middle < 0.42 && features.ring < 0.42 && features.pinky < 0.42;

    this.samples.push({
      timestampMs,
      x: centerX,
      y: centerY,
      palmSize: Math.max(palmSize, 1e-4),
      isOpenHand: fourExtMin >= 0.52 && features.thumbIndexPinchDist > 0.44,
      isClosedFist: fourMax <= 0.38,
      indexExt: features.index,
      mrpFolded,
      indexTipX: features.indexTip.x,
      indexTipY: features.indexTip.y,
      palmSign: features.palmSign,
      extendedCount,
    });

    const cutoff = timestampMs - this.windowMs;
    while (this.samples.length > 0 && this.samples[0].timestampMs < cutoff) {
      this.samples.shift();
    }

    this.updatePalmFlipState(features.palmSign, extendedCount, timestampMs);

    return this.analyze(timestampMs);
  }

  private updatePalmFlipState(
    palmSign: number,
    extendedCount: number,
    timestampMs: number,
  ): void {
    if (extendedCount < 3) {
      this.flipState = 'idle';
      this.flipArmStartMs = null;
      this.flipCrossStartMs = 0;
      return;
    }

    const absSign = Math.abs(palmSign);
    const sign = palmSign >= 0 ? 1 : -1;

    if (this.flipState === 'idle') {
      if (absSign >= 0.3) {
        if (this.flipArmStartMs === null) {
          this.flipArmStartMs = timestampMs;
          this.flipArmedSign = sign;
        } else if (sign !== this.flipArmedSign) {
          this.flipArmStartMs = timestampMs;
          this.flipArmedSign = sign;
        } else if (timestampMs - this.flipArmStartMs >= 90) {
          this.flipState = 'armed';
        }
      } else {
        this.flipArmStartMs = null;
      }
      return;
    }

    if (this.flipState === 'armed') {
      if (absSign <= 0.16) {
        this.flipState = 'crossing';
        this.flipCrossStartMs = timestampMs;
      } else if (sign !== this.flipArmedSign && absSign >= 0.28) {
        this.palmFlipHoldUntilMs = timestampMs + 340;
        this.palmFlipScoreHeld = clamp01(0.76 + 0.16 * absSign);
        this.flipArmedSign = sign;
        this.flipArmStartMs = timestampMs;
      }
      return;
    }

    if (this.flipState === 'crossing') {
      const elapsed = timestampMs - this.flipCrossStartMs;
      if (elapsed > 650) {
        this.flipState = 'idle';
        this.flipArmStartMs = null;
        return;
      }
      if (sign === -this.flipArmedSign && absSign >= 0.26) {
        if (elapsed >= 15) {
          this.palmFlipHoldUntilMs = timestampMs + 340;
          this.palmFlipScoreHeld = clamp01(0.78 + 0.18 * absSign);
        }
        this.flipState = 'armed';
        this.flipArmedSign = sign;
        this.flipArmStartMs = timestampMs;
      }
    }
  }

  analyze(nowMs?: number): TemporalWaveMetrics {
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
        netDx: 0,
        netDy: 0,
        swipeUpScore: 0,
        isSwipingUp: false,
        swipeDownScore: 0,
        isSwipingDown: false,
        palmScaleRatio: 1,
        palmPushScore: 0,
        isPushingForward: false,
        openCloseTransitions: 0,
        emergencyPulseScore: 0,
        isEmergencyPulsing: false,
        indexCurlTransitions: 0,
        beckonScore: 0,
        isBeckoning: false,
        circleSweepDeg: 0,
        circleRadius: 0,
        circleScore: 0,
        isCircling: false,
        palmFlipScore: 0,
        palmFlipDetected: false,
      };
    }

    const last = this.samples[count - 1];
    const currentNow = nowMs ?? last.timestampMs;

    // -----------------------------------------------------------------------
    // 1. Wave & Stationary analysis on 1250ms sub-window (preserves Stop vs Hello)
    // -----------------------------------------------------------------------
    const waveCutoff = currentNow - WAVE_WINDOW_MS;
    const waveSamples = this.samples.filter((s) => s.timestampMs >= waveCutoff);
    const wCount = waveSamples.length;
    const wFirst = waveSamples[0] ?? this.samples[0];
    const wLast = waveSamples[wCount - 1] ?? last;
    const windowDurationMs = Math.max(1, wLast.timestampMs - wFirst.timestampMs);

    const meanPalm =
      waveSamples.reduce((sum, s) => sum + s.palmSize, 0) / Math.max(1, wCount);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let cumulativeTravelX = 0;
    let totalDistance = 0;
    let lastDir = 0;
    let accumSincePivot = 0;
    let directionReversals = 0;

    for (let i = 0; i < wCount; i++) {
      const s = waveSamples[i];
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.y > maxY) maxY = s.y;

      if (i > 0) {
        const prev = waveSamples[i - 1];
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

    const peakToPeakX = wCount >= 2 ? (maxX - minX) / meanPalm : 0;
    const peakToPeakY = wCount >= 2 ? (maxY - minY) / meanPalm : 0;
    const totalDisp = Math.hypot(peakToPeakX, peakToPeakY);
    const durationSec = windowDurationMs / 1000;
    const meanSpeed = totalDistance / Math.max(durationSec, 0.05);

    const amplitudeScore = clamp01((peakToPeakX - 0.16) / (0.48 - 0.16));
    const travelScore = clamp01((cumulativeTravelX - 0.4) / (1.05 - 0.4));
    const reversalScore = clamp01(directionReversals / 2);

    const waveScore = clamp01(
      0.32 * amplitudeScore + 0.34 * travelScore + 0.34 * reversalScore,
    );

    const isWaving =
      wCount >= 5 &&
      directionReversals >= 1 &&
      peakToPeakX >= 0.24 &&
      cumulativeTravelX >= 0.52 &&
      waveScore >= 0.56;

    // -----------------------------------------------------------------------
    // 2. Vertical Swipes (Up / Down) over 180..750ms window
    // -----------------------------------------------------------------------
    const swipeWindow = this.samples.filter(
      (s) => s.timestampMs >= currentNow - 750,
    );
    const swipeFirst = swipeWindow[0] ?? wFirst;
    const swipeDuration = wLast.timestampMs - swipeFirst.timestampMs;
    const netDx = (wLast.x - swipeFirst.x) / meanPalm;
    const netDy = (wLast.y - swipeFirst.y) / meanPalm;
    const openRatioSwipe =
      swipeWindow.filter((s) => s.extendedCount >= 3).length /
      Math.max(1, swipeWindow.length);

    const verticalDominance = Math.abs(netDy) >= 1.65 * Math.max(Math.abs(netDx), 0.05);

    const swipeUpRaw =
      !isWaving &&
      swipeWindow.length >= 4 &&
      swipeDuration >= 160 &&
      openRatioSwipe >= 0.6 &&
      directionReversals <= 1 &&
      verticalDominance &&
      netDy <= -0.52
        ? clamp01(0.55 + 0.45 * clamp01((-netDy - 0.45) / (0.9 - 0.45)))
        : 0;
    const isSwipingUp = swipeUpRaw >= 0.65;

    const swipeDownRaw =
      !isWaving &&
      swipeWindow.length >= 4 &&
      swipeDuration >= 160 &&
      openRatioSwipe >= 0.6 &&
      directionReversals <= 1 &&
      verticalDominance &&
      netDy >= 0.52
        ? clamp01(0.55 + 0.45 * clamp01((netDy - 0.45) / (0.9 - 0.45)))
        : 0;
    const isSwipingDown = swipeDownRaw >= 0.65;

    // -----------------------------------------------------------------------
    // 3. Palm Push Forward (Apparent palm span expansion ratio)
    // -----------------------------------------------------------------------
    const pushWindow = this.samples.filter(
      (s) => s.timestampMs >= currentNow - 820,
    );
    let palmScaleRatio = 1;
    let palmPushScore = 0;
    let isPushingForward = false;
    if (pushWindow.length >= 5) {
      const earlySlice = pushWindow.slice(0, 2);
      const lateSlice = pushWindow.slice(-2);
      const earlyPalm =
        earlySlice.reduce((sum, s) => sum + s.palmSize, 0) / earlySlice.length;
      const latePalm =
        lateSlice.reduce((sum, s) => sum + s.palmSize, 0) / lateSlice.length;
      const pushDuration =
        pushWindow[pushWindow.length - 1].timestampMs - pushWindow[0].timestampMs;
      const pushDx = Math.abs(
        (lateSlice[lateSlice.length - 1].x - earlySlice[0].x) / Math.max(earlyPalm, 1e-4),
      );
      const pushDy = Math.abs(
        (lateSlice[lateSlice.length - 1].y - earlySlice[0].y) / Math.max(earlyPalm, 1e-4),
      );
      const openRatioPush =
        pushWindow.filter((s) => s.extendedCount >= 4).length / pushWindow.length;

      palmScaleRatio = latePalm / Math.max(earlyPalm, 1e-4);
      if (
        !isWaving &&
        !isSwipingUp &&
        !isSwipingDown &&
        pushDuration >= 200 &&
        openRatioPush >= 0.65 &&
        pushDx <= 0.48 &&
        pushDy <= 0.48 &&
        palmScaleRatio >= 1.26
      ) {
        palmPushScore = clamp01(
          0.62 + 0.38 * clamp01((palmScaleRatio - 1.2) / (1.5 - 1.2)),
        );
        isPushingForward = palmPushScore >= 0.68;
      }
    }

    // -----------------------------------------------------------------------
    // 4. Emergency Open-Close Fist Pulse (Open <-> Closed transitions)
    // -----------------------------------------------------------------------
    let lastPoseState: 'open' | 'closed' | null = null;
    let openCloseTransitions = 0;
    for (const s of this.samples) {
      const pose: 'open' | 'closed' | null = s.isOpenHand
        ? 'open'
        : s.isClosedFist
          ? 'closed'
          : null;
      if (pose) {
        if (lastPoseState && pose !== lastPoseState) {
          openCloseTransitions += 1;
        }
        lastPoseState = pose;
      }
    }
    const isEmergencyPulsing = openCloseTransitions >= 3;
    const emergencyPulseScore = isEmergencyPulsing
      ? clamp01(0.68 + 0.08 * openCloseTransitions)
      : 0;

    // -----------------------------------------------------------------------
    // 5. Index Beckon Oscillation (Index extended <-> curled while M,R,P folded)
    // -----------------------------------------------------------------------
    const beckonWindow = this.samples.filter(
      (s) => s.timestampMs >= currentNow - 1800,
    );
    let lastIndexState: 'ext' | 'curl' | null = null;
    let indexCurlTransitions = 0;
    let mrpValidCount = 0;
    for (const s of beckonWindow) {
      if (!s.mrpFolded) continue;
      mrpValidCount += 1;
      const st: 'ext' | 'curl' | null =
        s.indexExt >= 0.6 ? 'ext' : s.indexExt <= 0.42 ? 'curl' : null;
      if (st) {
        if (lastIndexState && st !== lastIndexState) {
          indexCurlTransitions += 1;
        }
        lastIndexState = st;
      }
    }
    const isBeckoning =
      mrpValidCount >= 5 && indexCurlTransitions >= 2;
    const beckonScore = isBeckoning
      ? clamp01(0.68 + 0.1 * indexCurlTransitions)
      : 0;

    // -----------------------------------------------------------------------
    // 6. Circular Index Fingertip Trajectory (Kazuhito00 point-history inspired)
    // -----------------------------------------------------------------------
    const circleWindow = this.samples.filter(
      (s) =>
        s.timestampMs >= currentNow - 1400 &&
        s.mrpFolded &&
        s.indexExt >= 0.52,
    );
    let circleSweepDeg = 0;
    let circleRadius = 0;
    let circleScore = 0;
    let isCircling = false;

    if (circleWindow.length >= 7) {
      const cx =
        circleWindow.reduce((sum, s) => sum + s.indexTipX, 0) /
        circleWindow.length;
      const cy =
        circleWindow.reduce((sum, s) => sum + s.indexTipY, 0) /
        circleWindow.length;
      const cPalm =
        circleWindow.reduce((sum, s) => sum + s.palmSize, 0) /
        circleWindow.length;

      let radiusSum = 0;
      let totalSignedAngle = 0;
      let posSteps = 0;
      let negSteps = 0;

      for (let i = 0; i < circleWindow.length; i++) {
        const p = circleWindow[i];
        const rx = (p.indexTipX - cx) / cPalm;
        const ry = (p.indexTipY - cy) / cPalm;
        radiusSum += Math.hypot(rx, ry);

        if (i > 0) {
          const prev = circleWindow[i - 1];
          const px = (prev.indexTipX - cx) / cPalm;
          const py = (prev.indexTipY - cy) / cPalm;
          const cross = px * ry - py * rx;
          const dot = px * rx + py * ry;
          const dTheta = Math.atan2(cross, dot);
          if (Math.abs(dTheta) > 0.03) {
            totalSignedAngle += dTheta;
            if (dTheta > 0) posSteps += 1;
            else negSteps += 1;
          }
        }
      }

      circleRadius = radiusSum / circleWindow.length;
      circleSweepDeg = (Math.abs(totalSignedAngle) * 180) / Math.PI;
      const totalDirSteps = posSteps + negSteps;
      const consistency =
        totalDirSteps > 0
          ? Math.max(posSteps, negSteps) / totalDirSteps
          : 0;

      if (circleRadius >= 0.16 && circleSweepDeg >= 225 && consistency >= 0.72) {
        isCircling = true;
        circleScore = clamp01(
          0.62 +
            0.22 * clamp01((circleSweepDeg - 210) / (360 - 210)) +
            0.16 * consistency,
        );
      }
    }

    // -----------------------------------------------------------------------
    // 7. Palm Flip Hold Check
    // -----------------------------------------------------------------------
    const palmFlipDetected =
      currentNow <= this.palmFlipHoldUntilMs &&
      !isWaving &&
      directionReversals <= 1;
    const palmFlipScore = palmFlipDetected ? this.palmFlipScoreHeld : 0;

    // -----------------------------------------------------------------------
    // 8. Stationary Check (Blocked if ANY dynamic gesture is active or starting)
    // -----------------------------------------------------------------------
    const driftPenalty = clamp01(1 - (totalDisp - 0.06) / (0.28 - 0.06));
    const speedPenalty = clamp01(1 - (meanSpeed - 0.15) / (0.85 - 0.15));
    const durationGate = clamp01(windowDurationMs / STATIONARY_MIN_DURATION_MS);
    const stationaryScore = clamp01(
      durationGate * (0.6 * driftPenalty + 0.4 * speedPenalty),
    );

    const anyDynamicActive =
      isWaving ||
      isSwipingUp ||
      isSwipingDown ||
      isPushingForward ||
      isEmergencyPulsing ||
      openCloseTransitions >= 2 ||
      isBeckoning ||
      isCircling ||
      palmFlipDetected;

    const isStationary =
      !anyDynamicActive &&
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
      netDx,
      netDy,
      swipeUpScore: swipeUpRaw,
      isSwipingUp,
      swipeDownScore: swipeDownRaw,
      isSwipingDown,
      palmScaleRatio,
      palmPushScore,
      isPushingForward,
      openCloseTransitions,
      emergencyPulseScore,
      isEmergencyPulsing,
      indexCurlTransitions,
      beckonScore,
      isBeckoning,
      circleSweepDeg,
      circleRadius,
      circleScore,
      isCircling,
      palmFlipScore,
      palmFlipDetected,
    };
  }
}
