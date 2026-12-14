import { getActiveGestures, getGestureById } from '../services/gestureRegistry';
import type {
  FingerAnalysis,
  FrameClassification,
  GestureDefinition,
  GestureId,
  LandmarkPoint,
  RecognitionPipelineState,
  StabilizedRecognitionState,
} from '../types/gesture';
import { classifyLandmarks } from './classifier';
import { computePoseDelta, extractFingerAnalysis } from './geometry';
import { TemporalMotionTracker } from './temporal';

export interface StabilizerConfig {
  /** Number of matching frames required to confirm a static gesture */
  requiredStableFrames: number;
  /** Minimum time in ms to confirm a gesture (prevents instant flicker on high-refresh displays) */
  requiredStableDurationMs: number;
  /** Cooldown in ms before re-triggering the SAME gesture after releasing it */
  cooldownMs: number;
  /** Brief safety gap in ms when transitioning directly to a DIFFERENT gesture */
  interGestureCooldownMs: number;
  /** Duration of unrecognized hand before showing "Gesture not recognized" */
  unknownGraceMs: number;
  /** Duration of no-hand before resetting same-gesture hold lock */
  noHandResetMs: number;
  /** Duration of clearly changed/neutral pose before clearing hold lock */
  transitionResetMs: number;
  /** Grace window (ms) for 1-2 blurry/dropped frames during validation */
  candidateMissGraceMs: number;
  /** Translation/scale-invariant pose delta threshold indicating a real gesture change */
  poseChangeThreshold: number;
  /** Duration (ms) to keep GESTURE_RECOGNIZED banner state visible after confirmation */
  recognizedDisplayMs: number;
}

export const DEFAULT_STABILIZER_CONFIG: StabilizerConfig = {
  requiredStableFrames: 3,
  requiredStableDurationMs: 280,
  cooldownMs: 1000,
  interGestureCooldownMs: 220,
  unknownGraceMs: 400,
  noHandResetMs: 320,
  transitionResetMs: 340,
  candidateMissGraceMs: 110,
  poseChangeThreshold: 0.28,
  recognizedDisplayMs: 750,
};

/**
 * Coordinates fast multi-frame stability validation, smart same-gesture hold suppression,
 * landmark-based gesture transition detection, duplicate-event prevention, ambiguity
 * disambiguation, unknown rejection, and multi-hand guards.
 */
export class GestureStabilizer {
  private readonly config: StabilizerConfig;
  private readonly hasCustomDurationOverride: boolean;
  private readonly hasCustomCooldownOverride: boolean;
  private readonly temporalTracker = new TemporalMotionTracker();

  private candidateId: GestureId | null = null;
  private candidateFrames = 0;
  private candidateStartMs = 0;
  private candidateMissStartMs: number | null = null;

  private lastConfirmedGesture: GestureDefinition | null = null;
  private lastConfirmedAtMs = 0;
  private lastConfirmedCooldownMs = DEFAULT_STABILIZER_CONFIG.cooldownMs;
  private confirmationSeq = 0;

  private activeHoldGestureId: GestureId | null = null;
  private activeHoldFeatures: FingerAnalysis | null = null;
  private activeHoldIsDynamic = false;
  private holdChangeStartMs: number | null = null;
  private recognizedBannerUntilMs = 0;
  private readyForNextUntilMs = 0;

  private unknownStartMs: number | null = null;
  private noHandStartMs: number | null = null;
  private handPresentStartMs: number | null = null;
  private handFramesSinceEntry = 0;
  private gestureCycleStartMs: number | null = null;

  private prevFeatures: FingerAnalysis | null = null;
  private prevFeatureMs = 0;

  constructor(config: Partial<StabilizerConfig> = {}) {
    this.config = { ...DEFAULT_STABILIZER_CONFIG, ...config };
    this.hasCustomDurationOverride = config.requiredStableDurationMs !== undefined;
    this.hasCustomCooldownOverride = config.cooldownMs !== undefined;
  }

  reset(): void {
    this.temporalTracker.reset();
    this.candidateId = null;
    this.candidateFrames = 0;
    this.candidateStartMs = 0;
    this.candidateMissStartMs = null;
    this.lastConfirmedGesture = null;
    this.lastConfirmedAtMs = 0;
    this.lastConfirmedCooldownMs = this.config.cooldownMs;
    this.confirmationSeq = 0;
    this.activeHoldGestureId = null;
    this.activeHoldFeatures = null;
    this.activeHoldIsDynamic = false;
    this.holdChangeStartMs = null;
    this.recognizedBannerUntilMs = 0;
    this.readyForNextUntilMs = 0;
    this.unknownStartMs = null;
    this.noHandStartMs = null;
    this.handPresentStartMs = null;
    this.handFramesSinceEntry = 0;
    this.gestureCycleStartMs = null;
    this.prevFeatures = null;
    this.prevFeatureMs = 0;
  }

  private isHoldPoseStillActive(
    features: FingerAnalysis,
    classification: FrameClassification,
    temporalIsStationary: boolean,
  ): boolean {
    if (!this.activeHoldGestureId) return false;
    const heldId = this.activeHoldGestureId;
    const heldThreshold = this.lastConfirmedGesture?.confidenceThreshold ?? 0.74;
    const heldScore = classification.scores[heldId] ?? 0;

    if (this.activeHoldIsDynamic) {
      // Keep dynamic gesture locked while hand stays moving or holds the same base shape
      if (!temporalIsStationary) {
        if (!this.activeHoldFeatures) return true;
        return computePoseDelta(features, this.activeHoldFeatures) < 0.45;
      }
      return false;
    }

    if (heldScore >= heldThreshold * 0.72) {
      return true;
    }
    if (heldId === 'open_palm' && features.openHandPoseScore >= 0.6) {
      return true;
    }
    if (!this.activeHoldFeatures) return false;
    return computePoseDelta(features, this.activeHoldFeatures) < this.config.poseChangeThreshold;
  }

  private getHoldBannerState(timestampMs: number): RecognitionPipelineState {
    return timestampMs < this.recognizedBannerUntilMs
      ? 'GESTURE_RECOGNIZED'
      : 'WAITING_FOR_GESTURE_CHANGE';
  }

  processHands(
    hands: LandmarkPoint[][],
    timestampMs: number,
    options: {
      paused?: boolean;
      aspectRatio?: number;
      mirrored?: boolean;
      gestures?: GestureDefinition[];
    } = {},
  ): StabilizedRecognitionState {
    if (options.paused) {
      return {
        status: 'paused',
        pipelineState: 'WAITING_FOR_HAND',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: hands.length,
        message: 'Recognition paused. Resume when ready.',
        shouldSpeakAndSave: false,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs: null,
        frameClassification: null,
      };
    }

    // No-hand handling
    if (hands.length === 0) {
      this.temporalTracker.reset();
      this.candidateId = null;
      this.candidateFrames = 0;
      this.candidateMissStartMs = null;
      this.unknownStartMs = null;
      this.holdChangeStartMs = null;
      this.handPresentStartMs = null;
      this.handFramesSinceEntry = 0;
      this.gestureCycleStartMs = null;
      this.prevFeatures = null;
      this.prevFeatureMs = 0;

      if (this.noHandStartMs === null) {
        this.noHandStartMs = timestampMs;
      } else if (
        this.activeHoldGestureId !== null &&
        timestampMs - this.noHandStartMs >= this.config.noHandResetMs
      ) {
        // User removed hand long enough -> reset hold lock so next gesture is ready
        this.activeHoldGestureId = null;
        this.activeHoldFeatures = null;
        this.activeHoldIsDynamic = false;
        this.recognizedBannerUntilMs = 0;
        this.readyForNextUntilMs = timestampMs + 500;
      }

      return {
        status: 'no_hand',
        pipelineState: 'WAITING_FOR_HAND',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: 0,
        message: 'No hand detected. Show one hand clearly in front of the camera.',
        shouldSpeakAndSave: false,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs: null,
        frameClassification: null,
      };
    }

    this.noHandStartMs = null;

    // Multiple-hand handling
    if (hands.length > 1) {
      this.temporalTracker.reset();
      this.candidateId = null;
      this.candidateFrames = 0;
      this.candidateMissStartMs = null;
      this.unknownStartMs = null;
      this.holdChangeStartMs = null;
      this.prevFeatures = null;
      this.prevFeatureMs = 0;

      return {
        status: 'multiple_hands',
        pipelineState: 'DETECTING_HAND',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: hands.length,
        message: 'Multiple hands detected. Please show one hand at a time.',
        shouldSpeakAndSave: false,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs: null,
        frameClassification: null,
      };
    }

    // Track hand entry for DETECTING_HAND -> ANALYZING_GESTURE transition
    if (this.handPresentStartMs === null) {
      this.handPresentStartMs = timestampMs;
      this.handFramesSinceEntry = 1;
    } else {
      this.handFramesSinceEntry += 1;
    }
    if (this.gestureCycleStartMs === null && this.activeHoldGestureId === null) {
      this.gestureCycleStartMs = timestampMs;
    }

    const hand = hands[0];
    const aspectRatio = options.aspectRatio ?? 1;
    const mirrored = options.mirrored ?? false;

    // Single-pass feature extraction shared by motion tracker and classifier
    const extracted = extractFingerAnalysis(hand, aspectRatio, mirrored);
    const { features } = extracted;

    const dtSec = Math.max(0.016, (timestampMs - this.prevFeatureMs) / 1000);
    const framePoseDelta = this.prevFeatures
      ? computePoseDelta(features, this.prevFeatures)
      : 0;
    const isMorphingFast =
      this.prevFeatures !== null &&
      framePoseDelta > 0.26 &&
      framePoseDelta / dtSec > 2.0;
    this.prevFeatures = features;
    this.prevFeatureMs = timestampMs;

    const temporal = this.temporalTracker.push(
      hand,
      features.palmSize,
      timestampMs,
      aspectRatio,
      features,
      mirrored,
    );
    const activeList = options.gestures ?? getActiveGestures();
    const classification: FrameClassification = classifyLandmarks(
      hand,
      temporal,
      aspectRatio,
      { mirrored, gestures: activeList, precomputed: extracted },
    );

    const detectedId = classification.gestureId;

    // 1. Same held gesture -> keep locked without re-speaking or duplicating history
    if (this.activeHoldGestureId !== null && detectedId === this.activeHoldGestureId) {
      this.holdChangeStartMs = null;
      this.unknownStartMs = null;
      this.candidateId = null;
      this.candidateFrames = 0;
      this.candidateMissStartMs = null;

      const heldDef =
        activeList.find((g) => g.id === detectedId) ??
        getGestureById(detectedId) ??
        this.lastConfirmedGesture;

      return {
        status: 'cooldown',
        pipelineState: this.getHoldBannerState(timestampMs),
        candidateGesture: heldDef,
        confirmedGesture: heldDef,
        confidence: classification.confidence,
        stabilityProgress: 1,
        handCount: 1,
        message: heldDef
          ? `${heldDef.name} recognized — waiting for next gesture.`
          : 'Gesture already recognized — waiting for next gesture.',
        shouldSpeakAndSave: false,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs: null,
        frameClassification: classification,
      };
    }

    // 2. Unrecognized / mid-transition frame handling
    if (!detectedId) {
      // Check if we are currently holding a recognized gesture with only minor jitter/shift
      if (this.activeHoldGestureId !== null) {
        if (this.isHoldPoseStillActive(features, classification, temporal.isStationary)) {
          this.holdChangeStartMs = null;
          return {
            status: 'cooldown',
            pipelineState: this.getHoldBannerState(timestampMs),
            candidateGesture: this.lastConfirmedGesture,
            confirmedGesture: this.lastConfirmedGesture,
            confidence: classification.confidence,
            stabilityProgress: 1,
            handCount: 1,
            message: this.lastConfirmedGesture
              ? `${this.lastConfirmedGesture.name} recognized — waiting for next gesture.`
              : 'Waiting for next gesture.',
            shouldSpeakAndSave: false,
            confirmationId: this.confirmationSeq,
            recognitionLatencyMs: null,
            frameClassification: classification,
          };
        }

        if (this.holdChangeStartMs === null) {
          this.holdChangeStartMs = timestampMs;
        }
        if (timestampMs - this.holdChangeStartMs < this.config.transitionResetMs) {
          return {
            status: 'cooldown',
            pipelineState: this.getHoldBannerState(timestampMs),
            candidateGesture: this.lastConfirmedGesture,
            confirmedGesture: this.lastConfirmedGesture,
            confidence: classification.confidence,
            stabilityProgress: 1,
            handCount: 1,
            message: 'Gesture changing — detecting next pose...',
            shouldSpeakAndSave: false,
            confirmationId: this.confirmationSeq,
            recognitionLatencyMs: null,
            frameClassification: classification,
          };
        }

        // Pose genuinely left the recognized gesture -> unlock for next recognition
        this.activeHoldGestureId = null;
        this.activeHoldFeatures = null;
        this.activeHoldIsDynamic = false;
        this.holdChangeStartMs = null;
        this.recognizedBannerUntilMs = 0;
        this.readyForNextUntilMs = timestampMs + 450;
        this.gestureCycleStartMs = timestampMs;
      }

      // Brief single-frame miss tolerance while validating a candidate
      if (this.candidateId !== null) {
        if (this.candidateMissStartMs === null) {
          this.candidateMissStartMs = timestampMs;
        }
        if (timestampMs - this.candidateMissStartMs <= this.config.candidateMissGraceMs) {
          const prevCandidate =
            activeList.find((g) => g.id === this.candidateId) ??
            getGestureById(this.candidateId) ??
            null;
          return {
            status: 'stabilizing',
            pipelineState: prevCandidate ? 'VALIDATING_GESTURE' : 'ANALYZING_GESTURE',
            candidateGesture: prevCandidate,
            confirmedGesture: this.lastConfirmedGesture,
            confidence: classification.confidence,
            stabilityProgress: prevCandidate
              ? Math.min(0.95, this.candidateFrames / this.config.requiredStableFrames)
              : 0.15,
            handCount: 1,
            message: 'Analyzing Gesture...',
            shouldSpeakAndSave: false,
            confirmationId: this.confirmationSeq,
            recognitionLatencyMs: null,
            frameClassification: classification,
          };
        }
      }

      this.candidateId = null;
      this.candidateFrames = 0;
      this.candidateMissStartMs = null;

      if (this.unknownStartMs === null) {
        this.unknownStartMs = timestampMs;
      }

      const elapsedUnknown = timestampMs - this.unknownStartMs;
      if (elapsedUnknown >= this.config.unknownGraceMs) {
        this.activeHoldGestureId = null;
        this.activeHoldFeatures = null;
        this.activeHoldIsDynamic = false;
        this.gestureCycleStartMs = null;
        const isAmbiguous = Boolean(
          classification.ambiguousWith && classification.ambiguousWith.length > 0,
        );
        return {
          status: isAmbiguous ? 'ambiguous' : 'unknown',
          pipelineState: 'ANALYZING_GESTURE',
          candidateGesture: null,
          confirmedGesture: this.lastConfirmedGesture,
          confidence: classification.confidence,
          stabilityProgress: 0,
          handCount: 1,
          message: classification.reason || 'Gesture not recognized. Please try again.',
          shouldSpeakAndSave: false,
          confirmationId: this.confirmationSeq,
          recognitionLatencyMs: null,
          frameClassification: classification,
        };
      }

      const isInitialHandLock =
        this.handFramesSinceEntry === 1 &&
        timestampMs - (this.handPresentStartMs ?? timestampMs) < 50;
      const pipelineState: RecognitionPipelineState = isInitialHandLock
        ? 'DETECTING_HAND'
        : timestampMs < this.readyForNextUntilMs
          ? 'READY_FOR_NEXT_GESTURE'
          : 'ANALYZING_GESTURE';

      return {
        status: 'stabilizing',
        pipelineState,
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: classification.confidence,
        stabilityProgress: 0.15,
        handCount: 1,
        message: isInitialHandLock ? 'Detecting Hand...' : 'Analyzing hand shape...',
        shouldSpeakAndSave: false,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs: null,
        frameClassification: classification,
      };
    }

    // 3. A valid candidate gesture is detected (either fresh or transitioning from another)
    const priorUnknownStart = this.unknownStartMs;
    this.unknownStartMs = null;
    this.holdChangeStartMs = null;
    this.candidateMissStartMs = null;

    const gestureDef =
      activeList.find((g) => g.id === detectedId) ?? getGestureById(detectedId);
    if (!gestureDef) {
      return {
        status: 'unknown',
        pipelineState: 'ANALYZING_GESTURE',
        candidateGesture: null,
        confirmedGesture: this.lastConfirmedGesture,
        confidence: 0,
        stabilityProgress: 0,
        handCount: 1,
        message: 'Gesture definition unavailable.',
        shouldSpeakAndSave: false,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs: null,
        frameClassification: classification,
      };
    }

    const isTransitionToDifferentGesture =
      this.activeHoldGestureId !== null && this.activeHoldGestureId !== detectedId;

    // Track multi-frame stability for candidate gesture
    if (this.candidateId !== detectedId) {
      if (isTransitionToDifferentGesture || this.gestureCycleStartMs === null) {
        this.gestureCycleStartMs =
          gestureDef.isDynamic && priorUnknownStart !== null
            ? priorUnknownStart
            : timestampMs;
      }
      if (!gestureDef.isDynamic && isMorphingFast) {
        // Wait for fingers to settle out of rapid transition motion before counting frame 1
        this.candidateId = detectedId;
        this.candidateFrames = 0;
        this.candidateStartMs = timestampMs;
      } else {
        this.candidateId = detectedId;
        this.candidateFrames = 1;
        this.candidateStartMs = timestampMs;
      }
    } else if (gestureDef.isDynamic || !isMorphingFast) {
      if (this.candidateFrames === 0) {
        this.candidateStartMs = timestampMs;
      }
      this.candidateFrames += 1;
    }

    // Dynamic gestures already verified multi-frame temporal signatures, so require fewer confirmation frames
    const requiredFrames = gestureDef.isDynamic
      ? Math.max(2, Math.floor(this.config.requiredStableFrames / 2))
      : this.config.requiredStableFrames;

    const baseDuration = this.hasCustomDurationOverride
      ? this.config.requiredStableDurationMs
      : gestureDef.stabilityDurationMs;
    const requiredMs = gestureDef.isDynamic
      ? Math.min(180, baseDuration)
      : baseDuration;

    const frameProgress = Math.min(1, this.candidateFrames / requiredFrames);
    const timeProgress = Math.min(
      1,
      (timestampMs - this.candidateStartMs) / Math.max(1, requiredMs),
    );
    const stabilityProgress = Math.min(frameProgress, timeProgress);

    // Same-gesture repeat uses cooldownMs; transitioning to a DIFFERENT gesture uses
    // the short interGestureCooldownMs so new gestures are never blocked unnecessarily.
    const isSameAsLastConfirmed = this.lastConfirmedGesture?.id === detectedId;
    const activeCooldownMs = isSameAsLastConfirmed
      ? this.hasCustomCooldownOverride
        ? this.config.cooldownMs
        : this.lastConfirmedCooldownMs
      : Math.min(
          this.config.interGestureCooldownMs,
          this.hasCustomCooldownOverride
            ? this.config.cooldownMs
            : this.config.interGestureCooldownMs,
        );

    const inCooldown =
      this.lastConfirmedAtMs > 0 &&
      timestampMs - this.lastConfirmedAtMs < activeCooldownMs;

    if (
      this.candidateFrames >= requiredFrames &&
      timestampMs - this.candidateStartMs >= requiredMs &&
      !inCooldown
    ) {
      const cycleOrigin = this.gestureCycleStartMs ?? this.candidateStartMs;
      const recognitionLatencyMs = Math.max(1, Math.round(timestampMs - cycleOrigin));

      this.lastConfirmedGesture = gestureDef;
      this.lastConfirmedAtMs = timestampMs;
      this.lastConfirmedCooldownMs = this.hasCustomCooldownOverride
        ? this.config.cooldownMs
        : gestureDef.cooldownMs;
      this.confirmationSeq += 1;

      this.activeHoldGestureId = detectedId;
      this.activeHoldFeatures = features;
      this.activeHoldIsDynamic = gestureDef.isDynamic;
      this.recognizedBannerUntilMs = timestampMs + this.config.recognizedDisplayMs;
      this.readyForNextUntilMs = 0;
      this.gestureCycleStartMs = null;

      // Clear completed motion/pose history on confirmation so earlier gestures
      // do not bleed into subsequent static or dynamic transitions
      this.temporalTracker.reset();

      return {
        status: 'confirmed',
        pipelineState: 'GESTURE_RECOGNIZED',
        candidateGesture: gestureDef,
        confirmedGesture: gestureDef,
        confidence: classification.confidence,
        stabilityProgress: 1,
        handCount: 1,
        message: `Confirmed: ${gestureDef.name}`,
        shouldSpeakAndSave: true,
        confirmationId: this.confirmationSeq,
        recognitionLatencyMs,
        frameClassification: classification,
      };
    }

    return {
      status: inCooldown ? 'cooldown' : 'stabilizing',
      pipelineState: 'VALIDATING_GESTURE',
      candidateGesture: gestureDef,
      confirmedGesture: this.lastConfirmedGesture,
      confidence: classification.confidence,
      stabilityProgress,
      handCount: 1,
      message: inCooldown
        ? `Hold ${gestureDef.shortName} steady...`
        : `Hold ${gestureDef.shortName} steady (${Math.round(stabilityProgress * 100)}%)`,
      shouldSpeakAndSave: false,
      confirmationId: this.confirmationSeq,
      recognitionLatencyMs: null,
      frameClassification: classification,
    };
  }
}
