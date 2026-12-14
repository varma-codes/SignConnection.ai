import { getActiveGestures } from '../services/gestureRegistry';
import type {
  DirectionConstraint,
  FingerAnalysis,
  FingerConditionRule,
  FrameClassification,
  GestureDefinition,
  LandmarkPoint,
  TemporalConditionSpec,
  TemporalWaveMetrics,
} from '../types/gesture';
import {
  LANDMARK,
  clamp01,
  extractFingerAnalysis,
} from './geometry';

export const ZERO_TEMPORAL: TemporalWaveMetrics = {
  sampleCount: 1,
  windowDurationMs: 0,
  peakToPeakX: 0,
  cumulativeTravelX: 0,
  directionReversals: 0,
  meanSpeed: 0,
  isStationary: true,
  isWaving: false,
  waveScore: 0,
  stationaryScore: 1,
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

function foldScore(extension: number): number {
  return clamp01(1 - extension);
}

function evaluateDirection(
  dir: DirectionConstraint | undefined,
  fingerKey: 'thumb' | 'index' | 'middle' | 'ring' | 'pinky',
  features: FingerAnalysis,
): { pass: boolean; score: number } {
  if (!dir || dir === 'any') return { pass: true, score: 1 };

  if (fingerKey === 'thumb') {
    if (dir === 'up') {
      const pass = features.thumbUpwardness >= 0.45;
      const score = clamp01((features.thumbUpwardness - 0.35) / (0.85 - 0.35));
      return { pass, score };
    }
    if (dir === 'down') {
      const pass = features.thumbUpwardness <= -0.45;
      const score = clamp01((-features.thumbUpwardness - 0.35) / (0.85 - 0.35));
      return { pass, score };
    }
    if (dir === 'sideways') {
      const absVert = Math.abs(features.thumbUpwardness);
      return {
        pass: absVert <= 0.58,
        score: clamp01((0.68 - absVert) / 0.45),
      };
    }
    return { pass: true, score: 1 };
  }

  if (fingerKey === 'index') {
    const { x, y } = features.indexDir;
    if (dir === 'up') {
      const pass = -y >= 0.42;
      const score = clamp01((-y - 0.35) / (0.85 - 0.35));
      return { pass, score };
    }
    if (dir === 'down') {
      const pass = y >= 0.56;
      const score = clamp01((y - 0.45) / (0.9 - 0.45));
      return { pass, score };
    }
    if (dir === 'left') {
      const pass = x <= -0.62 && Math.abs(y) <= 0.52;
      const score = clamp01((-x - 0.5) / (0.92 - 0.5));
      return { pass, score };
    }
    if (dir === 'right') {
      const pass = x >= 0.62 && Math.abs(y) <= 0.52;
      const score = clamp01((x - 0.5) / (0.92 - 0.5));
      return { pass, score };
    }
  }

  return { pass: true, score: 1 };
}

function evaluateFingerRule(
  rule: FingerConditionRule,
  fingerKey: 'thumb' | 'index' | 'middle' | 'ring' | 'pinky',
  features: FingerAnalysis,
): { pass: boolean; score: number } {
  const val = features[fingerKey];

  if (rule.min !== undefined && val < rule.min) {
    return { pass: false, score: 0 };
  }
  if (rule.max !== undefined && val > rule.max) {
    return { pass: false, score: 0 };
  }

  let baseScore = 1;
  if (rule.state === 'extended') {
    const minReq = rule.min ?? 0.52;
    if (val < minReq) return { pass: false, score: 0 };
    baseScore = val;
  } else if (rule.state === 'folded') {
    const maxReq = rule.max ?? 0.44;
    if (val > maxReq) return { pass: false, score: 0 };
    baseScore = foldScore(val);
  } else {
    // 'any' (or bounded by min/max)
    baseScore = 0.85;
  }

  const dirEval = evaluateDirection(rule.direction, fingerKey, features);
  if (!dirEval.pass) return { pass: false, score: 0 };

  return {
    pass: true,
    score: clamp01(rule.direction && rule.direction !== 'any' ? 0.6 * baseScore + 0.4 * dirEval.score : baseScore),
  };
}

function evaluateTemporalGate(
  spec: TemporalConditionSpec | undefined,
  temporal: TemporalWaveMetrics,
  conflictGroup?: string,
): { pass: boolean; weight: number; score: number } {
  const motion = spec?.motionType ?? 'none';

  switch (motion) {
    case 'stationary': {
      const blockedByMotion =
        temporal.isWaving ||
        temporal.isSwipingUp ||
        temporal.isSwipingDown ||
        temporal.isPushingForward ||
        temporal.isEmergencyPulsing ||
        temporal.palmFlipDetected ||
        temporal.openCloseTransitions >= 2 ||
        (conflictGroup === 'index_pointing' &&
          (temporal.isBeckoning ||
            temporal.isCircling ||
            temporal.indexCurlTransitions >= 1 ||
            (temporal.circleSweepDeg >= 75 && temporal.circleRadius >= 0.14)));

      if (!temporal.isStationary || blockedByMotion) {
        return { pass: false, weight: 0.38, score: 0 };
      }
      return { pass: true, weight: 0.34, score: temporal.stationaryScore };
    }

    case 'wave_x':
      if (!temporal.isWaving) return { pass: false, weight: 0.42, score: 0 };
      return { pass: true, weight: 0.42, score: temporal.waveScore };

    case 'open_close_pulse':
      if (!temporal.isEmergencyPulsing) return { pass: false, weight: 0.8, score: 0 };
      return { pass: true, weight: 0.85, score: temporal.emergencyPulseScore };

    case 'index_curl_pulse':
      if (!temporal.isBeckoning) return { pass: false, weight: 0.6, score: 0 };
      return { pass: true, weight: 0.62, score: temporal.beckonScore };

    case 'swipe_up':
      if (!temporal.isSwipingUp) return { pass: false, weight: 0.55, score: 0 };
      return { pass: true, weight: 0.55, score: temporal.swipeUpScore };

    case 'swipe_down':
      if (!temporal.isSwipingDown) return { pass: false, weight: 0.55, score: 0 };
      return { pass: true, weight: 0.55, score: temporal.swipeDownScore };

    case 'palm_push':
      if (!temporal.isPushingForward) return { pass: false, weight: 0.55, score: 0 };
      return { pass: true, weight: 0.55, score: temporal.palmPushScore };

    case 'palm_flip':
      if (!temporal.palmFlipDetected || temporal.isWaving) {
        return { pass: false, weight: 0.65, score: 0 };
      }
      return { pass: true, weight: 0.65, score: temporal.palmFlipScore };

    case 'index_circle':
      if (!temporal.isCircling) return { pass: false, weight: 0.62, score: 0 };
      return { pass: true, weight: 0.62, score: temporal.circleScore };

    case 'none':
    default: {
      // Static non-stationary poses still yield to active dynamic transitions in same group
      if (
        conflictGroup === 'index_pointing' &&
        (temporal.isBeckoning ||
          temporal.isCircling ||
          temporal.indexCurlTransitions >= 1 ||
          (temporal.circleSweepDeg >= 75 && temporal.circleRadius >= 0.14))
      ) {
        return { pass: false, weight: 0, score: 0 };
      }
      if (
        conflictGroup === 'open_hand_motion' &&
        (temporal.isWaving ||
          temporal.isSwipingUp ||
          temporal.isSwipingDown ||
          temporal.isPushingForward ||
          temporal.palmFlipDetected ||
          temporal.isEmergencyPulsing ||
          temporal.openCloseTransitions >= 2)
      ) {
        return { pass: false, weight: 0, score: 0 };
      }
      if (
        conflictGroup === 'fist_motion' &&
        (temporal.isEmergencyPulsing || temporal.openCloseTransitions >= 2)
      ) {
        return { pass: false, weight: 0, score: 0 };
      }
      return { pass: true, weight: 0, score: 1 };
    }
  }
}

/**
 * Evaluates any GestureDefinition declaratively against extracted 3D landmark features
 * and temporal motion state. Allows adding/editing gestures in the registry without
 * rewriting core classification code.
 */
export function scoreGestureDefinition(
  gesture: GestureDefinition,
  features: FingerAnalysis,
  normalized: LandmarkPoint[],
  temporal: TemporalWaveMetrics,
): number {
  if (!gesture.active || gesture.recognitionMethod === 'experimental') {
    return 0;
  }

  const cond = gesture.landmarkConditions;

  // 1. Check temporal constraint first
  const tempEval = evaluateTemporalGate(
    gesture.temporalConditions,
    temporal,
    gesture.conflictGroup,
  );
  if (!tempEval.pass) {
    return 0;
  }

  // 2. Evaluate all 5 finger state/direction conditions
  const fThumb = evaluateFingerRule(cond.thumb, 'thumb', features);
  const fIndex = evaluateFingerRule(cond.index, 'index', features);
  const fMiddle = evaluateFingerRule(cond.middle, 'middle', features);
  const fRing = evaluateFingerRule(cond.ring, 'ring', features);
  const fPinky = evaluateFingerRule(cond.pinky, 'pinky', features);

  if (
    !fThumb.pass ||
    !fIndex.pass ||
    !fMiddle.pass ||
    !fRing.pass ||
    !fPinky.pass
  ) {
    return 0;
  }

  // 3. Structural pinch, spread, clearance, and palm uprightness guards
  if (
    cond.thumbIndexPinchMax !== undefined &&
    features.thumbIndexPinchDist > cond.thumbIndexPinchMax
  ) {
    return 0;
  }
  if (
    cond.thumbIndexPinchMin !== undefined &&
    features.thumbIndexPinchDist < cond.thumbIndexPinchMin
  ) {
    return 0;
  }
  if (
    cond.indexMiddleGapMin !== undefined &&
    features.indexMiddleGap < cond.indexMiddleGapMin
  ) {
    return 0;
  }
  if (
    cond.thumbIndexGapMin !== undefined &&
    features.thumbIndexGap < cond.thumbIndexGapMin
  ) {
    return 0;
  }
  if (
    cond.palmUprightMin !== undefined &&
    features.palmUprightness < cond.palmUprightMin
  ) {
    return 0;
  }
  if (
    cond.palmUprightMax !== undefined &&
    features.palmUprightness > cond.palmUprightMax
  ) {
    return 0;
  }

  if (cond.thumbTuckedInPalm) {
    // Reject thumbs_up / thumbs_down poses when expecting a tucked thumb
    if (features.thumb >= 0.5 && Math.abs(features.thumbUpwardness) >= 0.48) {
      return 0;
    }
    if (features.thumbClearance > 0.85 && features.thumbTuckScore < 0.4) {
      return 0;
    }
  }

  // Special disambiguation guard between Closed Fist and forward Pinch Sorry
  if (gesture.id === 'closed_fist') {
    if (features.thumbIndexPinchDist <= 0.34 && features.index >= 0.22) {
      return 0;
    }
  }

  // 4. Compute high-precision weighted geometric score
  const fingerScores = [
    fThumb.score,
    fIndex.score,
    fMiddle.score,
    fRing.score,
    fPinky.score,
  ];
  const avgFinger =
    fingerScores.reduce((sum, s) => sum + s, 0) / fingerScores.length;
  const minFinger = Math.min(...fingerScores);
  let geomScore = 0.62 * avgFinger + 0.38 * minFinger;

  // Fine-grained domain bonuses/calibrations preserving exact legacy core 8 sensitivity
  if (gesture.id === 'thumbs_up' || gesture.id === 'thumbs_down') {
    const thumbTipY = normalized[LANDMARK.THUMB_TIP].y;
    const thumbMcpY = normalized[LANDMARK.THUMB_MCP].y;
    const indexMcpY = normalized[LANDMARK.INDEX_MCP].y;
    const tipCheck =
      gesture.id === 'thumbs_up'
        ? clamp01((Math.min(thumbMcpY, indexMcpY) - thumbTipY + 0.1) / 0.55)
        : clamp01((thumbTipY - Math.max(thumbMcpY, indexMcpY) + 0.1) / 0.55);
    const dirScore =
      gesture.id === 'thumbs_up'
        ? clamp01((features.thumbUpwardness - 0.35) / 0.5)
        : clamp01((-features.thumbUpwardness - 0.35) / 0.5);
    const fourFolded =
      0.55 * Math.min(fIndex.score, fMiddle.score, fRing.score, fPinky.score) +
      0.45 * ((fIndex.score + fMiddle.score + fRing.score + fPinky.score) / 4);
    geomScore = clamp01(
      0.32 * features.thumb + 0.28 * dirScore + 0.22 * fourFolded + 0.18 * tipCheck,
    );
  } else if (gesture.id === 'ok_sign' || gesture.id === 'pinch_sorry') {
    const maxPinch = cond.thumbIndexPinchMax ?? 0.5;
    const pinchQuality = clamp01((maxPinch + 0.04 - features.thumbIndexPinchDist) / (maxPinch - 0.1));
    const remainingScores =
      gesture.id === 'ok_sign'
        ? [fMiddle.score, fRing.score, fPinky.score]
        : [fMiddle.score, fRing.score, fPinky.score];
    const remAvg = remainingScores.reduce((a, b) => a + b, 0) / remainingScores.length;
    const remMin = Math.min(...remainingScores);
    geomScore = clamp01(0.42 * pinchQuality + 0.34 * remAvg + 0.24 * remMin);
  } else if (gesture.id === 'closed_fist') {
    const fourFoldedMin = Math.min(fIndex.score, fMiddle.score, fRing.score, fPinky.score);
    const fourFoldedAvg =
      (fIndex.score + fMiddle.score + fRing.score + fPinky.score) / 4;
    const fourFolded = 0.55 * fourFoldedMin + 0.45 * fourFoldedAvg;
    geomScore = clamp01(
      0.42 * fourFolded + 0.33 * fourFoldedMin + 0.25 * features.thumbTuckScore,
    );
  } else if (gesture.id === 'open_palm' || gesture.id === 'raised_hand') {
    const fourExtMin = Math.min(
      features.index,
      features.middle,
      features.ring,
      features.pinky,
    );
    const fourExtAvg =
      (features.index + features.middle + features.ring + features.pinky) / 4;
    const uprightScore = clamp01((features.palmUprightness - 0.25) / (0.78 - 0.25));
    geomScore = clamp01(0.45 * fourExtAvg + 0.3 * fourExtMin + 0.25 * uprightScore);
  } else if (gesture.id === 'palm_inverted_alert') {
    const fourExtMin = Math.min(
      features.index,
      features.middle,
      features.ring,
      features.pinky,
    );
    const fourExtAvg =
      (features.index + features.middle + features.ring + features.pinky) / 4;
    const downScore = clamp01((-features.palmUprightness - 0.35) / (0.85 - 0.35));
    geomScore = clamp01(0.45 * fourExtAvg + 0.3 * fourExtMin + 0.25 * downScore);
  }

  if (tempEval.weight > 0) {
    return clamp01((1 - tempEval.weight) * geomScore + tempEval.weight * tempEval.score);
  }
  return clamp01(geomScore);
}

/**
 * Classifies a single frame of 21 hand landmarks against all active gestures in the
 * centralized registry, resolving conflicts via temporal gating and top-2 confidence margins.
 */
export function classifyLandmarks(
  landmarks: LandmarkPoint[],
  temporal: TemporalWaveMetrics = ZERO_TEMPORAL,
  aspectRatio = 1,
  options: {
    mirrored?: boolean;
    gestures?: GestureDefinition[];
    precomputed?: { features: FingerAnalysis; normalized: LandmarkPoint[] };
  } = {},
): FrameClassification {
  const { features, normalized } =
    options.precomputed ??
    extractFingerAnalysis(landmarks, aspectRatio, options.mirrored ?? false);
  const candidates = options.gestures ?? getActiveGestures();

  const scores: Record<string, number> = {};
  let best: { gesture: GestureDefinition; score: number } | undefined;
  let second: { gesture: GestureDefinition; score: number } | undefined;

  for (let i = 0; i < candidates.length; i++) {
    const gesture = candidates[i];
    const score = scoreGestureDefinition(gesture, features, normalized, temporal);
    scores[gesture.id] = score;
    if (!best || score > best.score) {
      second = best;
      best = { gesture, score };
    } else if (!second || score > second.score) {
      second = { gesture, score };
    }
  }

  if (best && best.score >= best.gesture.confidenceThreshold) {
    // Disambiguation guard: if a second gesture is almost tied in score, avoid false guess
    const isNearTie =
      second &&
      second.score >= second.gesture.confidenceThreshold * 0.85 &&
      best.score - second.score < 0.06;

    if (isNearTie && second) {
      return {
        gestureId: null,
        confidence: best.score * 0.65,
        ambiguousWith: [best.gesture.id, second.gesture.id],
        reason: `Uncertain between ${best.gesture.shortName} and ${second.gesture.shortName}. Please hold clearly and try again.`,
        scores,
        features,
        temporal,
      };
    }

    return {
      gestureId: best.gesture.id,
      confidence: best.score,
      reason: `Matched ${best.gesture.name}`,
      scores,
      features,
      temporal,
    };
  }

  // Provide helpful disambiguation hint when an open hand is mid-transition
  if (
    features.openHandPoseScore >= 0.65 &&
    !temporal.isStationary &&
    !temporal.isWaving &&
    !temporal.isSwipingUp &&
    !temporal.isSwipingDown &&
    !temporal.isPushingForward &&
    !temporal.palmFlipDetected &&
    !temporal.isEmergencyPulsing
  ) {
    return {
      gestureId: null,
      confidence: features.openHandPoseScore * 0.55,
      reason:
        'Open hand detected — hold steady for Stop, wave for Hello, or swipe up/down.',
      scores,
      features,
      temporal,
    };
  }

  return {
    gestureId: null,
    confidence: best ? best.score : 0,
    reason: 'Gesture not recognized. Please try again.',
    scores,
    features,
    temporal,
  };
}
