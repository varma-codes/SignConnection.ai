import { GESTURE_BY_ID } from '../data/gestures';
import type {
  FrameClassification,
  GestureDefinition,
  GestureId,
  LandmarkPoint,
  StabilizedRecognitionState,
} from '../types/gesture';
import { classifyLandmarks } from './classifier';
import { extractFingerAnalysis } from './geometry';
import { TemporalMotionTracker } from './temporal';

export interface StabilizerConfig {
  /** Number of matching frames required to confirm a static gesture */
  requiredStableFrames: number;
  /** Minimum time in ms to confirm a gesture (prevents instant flicker on 120Hz screens) */
  requiredStableDurationMs: number;
  /** Cooldown in ms after confirming before another new gesture triggers */
  cooldownMs: number;
  /** Frames of unrecognized hand before showing "Gesture not recognized" */
  unknownGraceMs: number;
  /** Duration of no-hand before resetting same-gesture hold lock */
  noHandResetMs: number;
}

export const DEFAULT_STABILIZER_CONFIG: StabilizerConfig = {
  requiredStableFrames: 6,
  requiredStableDurationMs: 420,
  cooldownMs: 1600,
  unknownGraceMs: 450,
  noHandResetMs: 400,
};

/**
 * Coordinates multi-frame stability confirmation, debouncing, cooldown,
 * same-gesture hold suppression, unknown gesture handling, and multi-hand guards.
 */
export class GestureStabilizer {
  private readonly config: StabilizerConfig;
  private readonly temporalTracker = new TemporalMotionTracker();

  private candidateId: GestureId | null = null;
  private candidateFrames = 0;
  private candidateStartMs = 0;

  private lastConfirmedGesture: GestureDefinition | null = null;
  private lastConfirmedAtMs = 0;
  private activeHoldGestureId: GestureId | null = null;

  private unknownStartMs: number | null = null;
  private noHandStartMs: number | null = null;

  constructor(config: Partial<StabilizerConfig> = {}) {
    this.config = { ...DEFAULT_STABILIZER_CONFIG, ...config };
  }

  reset(): void {
    this.temporalTracker.reset();
    this.candidateId = null;
    this.candidateFrames = 0;
    this.candidateStartMs = 0;
    this.lastConfirmedGesture = null;
    this.lastConfirmedAtMs = 0;
    this.activeHoldGestureId = null;
    this.unknownStartMs = null;
    this.noHandStartMs = null;
  }

  processHands(
    hands: LandmarkPoint[][],
    timestampMs: number,
    options: { paused?: boolean; aspectRatio?: number } = {},
  ): StabilizedRecognitionState {
    if (options.paused) {
      return {
        status: 'paused',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: hands.length,
        message: 'Recognition paused. Resume when ready.',
        shouldSpeakAndSave: false,
        frameClassification: null,
      };
    }

    // No-hand handling
    if (hands.length === 0) {
      this.temporalTracker.reset();
      this.candidateId = null;
      this.candidateFrames = 0;
      this.unknownStartMs = null;

      if (this.noHandStartMs === null) {
        this.noHandStartMs = timestampMs;
      } else if (timestampMs - this.noHandStartMs >= this.config.noHandResetMs) {
        // User removed hand long enough -> allow re-triggering same gesture next time
        this.activeHoldGestureId = null;
      }

      return {
        status: 'no_hand',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: 0,
        message: 'No hand detected. Show one hand clearly in front of the camera.',
        shouldSpeakAndSave: false,
        frameClassification: null,
      };
    }

    this.noHandStartMs = null;

    // Multiple-hand handling
    if (hands.length > 1) {
      this.temporalTracker.reset();
      this.candidateId = null;
      this.candidateFrames = 0;
      this.unknownStartMs = null;

      return {
        status: 'multiple_hands',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: hands.length,
        message: 'Multiple hands detected. Please show one hand at a time.',
        shouldSpeakAndSave: false,
        frameClassification: null,
      };
    }

    const hand = hands[0];
    const aspectRatio = options.aspectRatio ?? 1;
    const { features } = extractFingerAnalysis(hand, aspectRatio);
    const temporal = this.temporalTracker.push(
      hand,
      features.palmSize,
      timestampMs,
      aspectRatio,
    );
    const classification: FrameClassification = classifyLandmarks(
      hand,
      temporal,
      aspectRatio,
    );

    const detectedId = classification.gestureId;

    // Unknown or uncertain gesture handling
    if (!detectedId) {
      this.candidateId = null;
      this.candidateFrames = 0;

      if (this.unknownStartMs === null) {
        this.unknownStartMs = timestampMs;
      }

      const elapsedUnknown = timestampMs - this.unknownStartMs;
      if (elapsedUnknown >= this.config.unknownGraceMs) {
        this.activeHoldGestureId = null;
        return {
          status: 'unknown',
          candidateGesture: null,
          confirmedGesture: this.lastConfirmedGesture,
          confidence: classification.confidence,
          stabilityProgress: 0,
          handCount: 1,
          message: classification.reason || 'Gesture not recognized. Please try again.',
          shouldSpeakAndSave: false,
          frameClassification: classification,
        };
      }

      return {
        status: 'stabilizing',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: classification.confidence,
        stabilityProgress: 0.15,
        handCount: 1,
        message: 'Analyzing hand shape...',
        shouldSpeakAndSave: false,
        frameClassification: classification,
      };
    }

    this.unknownStartMs = null;
    const gestureDef = GESTURE_BY_ID[detectedId];

    // If user is still continuously holding the exact same confirmed gesture,
    // keep displaying it calmly without re-speaking or duplicating history.
    if (this.activeHoldGestureId === detectedId) {
      return {
        status: 'cooldown',
        candidateGesture: gestureDef,
        confirmedGesture: gestureDef,
        confidence: classification.confidence,
        stabilityProgress: 1,
        handCount: 1,
        message: `${gestureDef.name} active (lower hand to send again).`,
        shouldSpeakAndSave: false,
        frameClassification: classification,
      };
    }

    // Track multi-frame stability for candidate gesture
    if (this.candidateId !== detectedId) {
      this.candidateId = detectedId;
      this.candidateFrames = 1;
      this.candidateStartMs = timestampMs;
    } else {
      this.candidateFrames += 1;
    }

    // Dynamic waving gesture already verified temporal sequence, so confirm with shorter hold
    const requiredFrames = gestureDef.isDynamic
      ? Math.max(2, Math.floor(this.config.requiredStableFrames / 2))
      : this.config.requiredStableFrames;
    const requiredMs = gestureDef.isDynamic
      ? Math.min(200, this.config.requiredStableDurationMs)
      : this.config.requiredStableDurationMs;

    const frameProgress = Math.min(1, this.candidateFrames / requiredFrames);
    const timeProgress = Math.min(
      1,
      (timestampMs - this.candidateStartMs) / Math.max(1, requiredMs),
    );
    const stabilityProgress = Math.min(frameProgress, timeProgress);

    const inCooldown =
      this.lastConfirmedAtMs > 0 &&
      timestampMs - this.lastConfirmedAtMs < this.config.cooldownMs;

    if (
      this.candidateFrames >= requiredFrames &&
      timestampMs - this.candidateStartMs >= requiredMs &&
      !inCooldown
    ) {
      this.lastConfirmedGesture = gestureDef;
      this.lastConfirmedAtMs = timestampMs;
      this.activeHoldGestureId = detectedId;

      return {
        status: 'confirmed',
        candidateGesture: gestureDef,
        confirmedGesture: gestureDef,
        confidence: classification.confidence,
        stabilityProgress: 1,
        handCount: 1,
        message: `Confirmed: ${gestureDef.name}`,
        shouldSpeakAndSave: true,
        frameClassification: classification,
      };
    }

    return {
      status: inCooldown ? 'cooldown' : 'stabilizing',
      candidateGesture: gestureDef,
      confirmedGesture: this.lastConfirmedGesture,
      confidence: classification.confidence,
      stabilityProgress,
      handCount: 1,
      message: inCooldown
        ? `Cooldown active — hold ${gestureDef.shortName} steady...`
        : `Hold ${gestureDef.shortName} steady (${Math.round(stabilityProgress * 100)}%)`,
      shouldSpeakAndSave: false,
      frameClassification: classification,
    };
  }
}
