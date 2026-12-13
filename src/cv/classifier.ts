import { GESTURE_BY_ID } from '../data/gestures';
import type {
  FrameClassification,
  GestureId,
  LandmarkPoint,
  TemporalWaveMetrics,
} from '../types/gesture';
import {
  LANDMARK,
  clamp01,
  distance3D,
  extractFingerAnalysis,
  normalizeVector,
  subtract,
} from './geometry';

const ZERO_TEMPORAL: TemporalWaveMetrics = {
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
};

function foldScore(extension: number): number {
  return clamp01(1 - extension);
}

/**
 * Classifies a single frame of 21 hand landmarks into one of the 8 predefined gestures,
 * combining landmark geometry with temporal motion metrics (distinguishing Stop vs Hello).
 */
export function classifyLandmarks(
  landmarks: LandmarkPoint[],
  temporal: TemporalWaveMetrics = ZERO_TEMPORAL,
  aspectRatio = 1,
): FrameClassification {
  const { features, normalized } = extractFingerAnalysis(landmarks, aspectRatio);

  const fIndex = foldScore(features.index);
  const fMiddle = foldScore(features.middle);
  const fRing = foldScore(features.ring);
  const fPinky = foldScore(features.pinky);
  const allFourFoldedAvg = (fIndex + fMiddle + fRing + fPinky) / 4;
  const allFourFoldedMin = Math.min(fIndex, fMiddle, fRing, fPinky);
  const fourFolded = 0.55 * allFourFoldedMin + 0.45 * allFourFoldedAvg;

  // Vertical projection check of thumb tip vs thumb MCP & index MCP
  const thumbTipY = normalized[LANDMARK.THUMB_TIP].y;
  const thumbMcpY = normalized[LANDMARK.THUMB_MCP].y;
  const indexMcpY = normalized[LANDMARK.INDEX_MCP].y;

  const tipAboveKnuckle = clamp01((Math.min(thumbMcpY, indexMcpY) - thumbTipY + 0.1) / 0.55);
  const tipBelowKnuckle = clamp01((thumbTipY - Math.max(thumbMcpY, indexMcpY) + 0.1) / 0.55);

  // 1. THUMBS UP
  const thumbUpDir = clamp01((features.thumbUpwardness - 0.35) / (0.85 - 0.35));
  const thumbsUpGuard =
    features.index < 0.45 &&
    features.middle < 0.45 &&
    features.ring < 0.45 &&
    features.pinky < 0.45 &&
    features.thumb >= 0.45 &&
    features.thumbUpwardness >= 0.45
      ? 1
      : 0;
  const thumbsUpScore =
    thumbsUpGuard *
    clamp01(0.32 * features.thumb + 0.28 * thumbUpDir + 0.22 * fourFolded + 0.18 * tipAboveKnuckle);

  // 2. THUMBS DOWN
  const thumbDownDir = clamp01((-features.thumbUpwardness - 0.35) / (0.85 - 0.35));
  const thumbsDownGuard =
    features.index < 0.45 &&
    features.middle < 0.45 &&
    features.ring < 0.45 &&
    features.pinky < 0.45 &&
    features.thumb >= 0.45 &&
    features.thumbUpwardness <= -0.45
      ? 1
      : 0;
  const thumbsDownScore =
    thumbsDownGuard *
    clamp01(0.32 * features.thumb + 0.28 * thumbDownDir + 0.22 * fourFolded + 0.18 * tipBelowKnuckle);

  // 3 & 5. OPEN HAND POSE (shared geometric foundation for Open Palm & Raised Hand)
  const fourExtendedMin = Math.min(features.index, features.middle, features.ring, features.pinky);
  const fourExtendedAvg =
    (features.index + features.middle + features.ring + features.pinky) / 4;
  const uprightScore = clamp01((features.palmUprightness - 0.25) / (0.78 - 0.25));
  const openHandPoseScore =
    fourExtendedMin >= 0.52 &&
    features.thumbIndexPinchDist > 0.48 &&
    features.palmUprightness >= 0.28
      ? clamp01(0.45 * fourExtendedAvg + 0.30 * fourExtendedMin + 0.25 * uprightScore)
      : 0;

  // Mutual exclusion between stationary Open Palm (Stop) and waving Raised Hand (Hello)
  const openPalmScore =
    openHandPoseScore > 0 && temporal.isStationary && !temporal.isWaving
      ? clamp01(0.62 * openHandPoseScore + 0.38 * temporal.stationaryScore)
      : 0;

  const raisedHandScore =
    openHandPoseScore > 0 && temporal.isWaving
      ? clamp01(0.58 * openHandPoseScore + 0.42 * temporal.waveScore)
      : 0;

  // 4. OK SIGN
  const pinchScore = clamp01((0.54 - features.thumbIndexPinchDist) / (0.54 - 0.14));
  const threeExtendedAvg = (features.middle + features.ring + features.pinky) / 3;
  const threeExtendedMin = Math.min(features.middle, features.ring, features.pinky);
  const okGuard =
    features.thumbIndexPinchDist <= 0.50 &&
    threeExtendedMin >= 0.48 &&
    threeExtendedAvg >= 0.60
      ? 1
      : 0;
  const okSignScore =
    okGuard * clamp01(0.42 * pinchScore + 0.34 * threeExtendedAvg + 0.24 * threeExtendedMin);

  // 6. SHAKA GESTURE
  const middleThreeFolded = Math.min(fIndex, fMiddle, fRing);
  const middleThreeAvg = (fIndex + fMiddle + fRing) / 3;
  const shakaGuard =
    features.thumb >= 0.48 &&
    features.pinky >= 0.56 &&
    features.index < 0.44 &&
    features.middle < 0.42 &&
    features.ring < 0.44
      ? 1
      : 0;
  const shakaScore =
    shakaGuard *
    clamp01(
      0.32 * features.thumb +
        0.34 * features.pinky +
        0.20 * middleThreeAvg +
        0.14 * middleThreeFolded,
    );

  // 7. INDEX FINGER UP
  const indexDir = normalizeVector(
    subtract(normalized[LANDMARK.INDEX_TIP], normalized[LANDMARK.INDEX_MCP]),
  );
  const indexUpwardness = clamp01((-indexDir.y - 0.35) / (0.85 - 0.35));
  const otherThreeFolded = Math.min(fMiddle, fRing, fPinky);
  const otherThreeAvg = (fMiddle + fRing + fPinky) / 3;
  const indexGuard =
    features.index >= 0.60 &&
    -indexDir.y >= 0.42 &&
    features.middle < 0.42 &&
    features.ring < 0.42 &&
    features.pinky < 0.42 &&
    features.thumbIndexPinchDist > 0.44
      ? 1
      : 0;
  const indexUpScore =
    indexGuard *
    clamp01(
      0.36 * features.index +
        0.24 * indexUpwardness +
        0.24 * otherThreeAvg +
        0.16 * otherThreeFolded,
    );

  // 8. CLOSED FIST
  const thumbToIndexPip = distance3D(
    normalized[LANDMARK.THUMB_TIP],
    normalized[LANDMARK.INDEX_PIP],
  );
  const thumbToMiddlePip = distance3D(
    normalized[LANDMARK.THUMB_TIP],
    normalized[LANDMARK.MIDDLE_PIP],
  );
  const thumbTuckedScore = clamp01(
    Math.max(
      1 - features.thumb,
      (0.88 - Math.min(thumbToIndexPip, thumbToMiddlePip)) / (0.88 - 0.25),
    ),
  );
  const notThumbsUpOrDown =
    !(features.thumb >= 0.50 && Math.abs(features.thumbUpwardness) >= 0.48);
  const fistGuard =
    features.index < 0.38 &&
    features.middle < 0.38 &&
    features.ring < 0.38 &&
    features.pinky < 0.38 &&
    notThumbsUpOrDown
      ? 1
      : 0;
  const closedFistScore =
    fistGuard * clamp01(0.42 * fourFolded + 0.33 * allFourFoldedMin + 0.25 * thumbTuckedScore);

  const scores: Record<GestureId, number> = {
    thumbs_up: thumbsUpScore,
    thumbs_down: thumbsDownScore,
    open_palm: openPalmScore,
    ok_sign: okSignScore,
    raised_hand: raisedHandScore,
    shaka: shakaScore,
    index_up: indexUpScore,
    closed_fist: closedFistScore,
  };

  let bestId: GestureId | null = null;
  let bestScore = 0;

  for (const id of Object.keys(scores) as GestureId[]) {
    const score = scores[id];
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  if (bestId) {
    const threshold = GESTURE_BY_ID[bestId].confidenceThreshold;
    if (bestScore >= threshold) {
      return {
        gestureId: bestId,
        confidence: bestScore,
        reason: `Matched ${GESTURE_BY_ID[bestId].name}`,
        scores,
        features,
        temporal,
      };
    }
  }

  // Provide helpful intermediate reason if an open hand is waiting for stability vs wave
  if (openHandPoseScore >= 0.65 && !temporal.isStationary && !temporal.isWaving) {
    return {
      gestureId: null,
      confidence: openHandPoseScore * 0.55,
      reason: 'Open hand detected — hold steady for Stop or wave for Hello.',
      scores,
      features,
      temporal,
    };
  }

  return {
    gestureId: null,
    confidence: bestScore,
    reason: 'Gesture not recognized. Please try again.',
    scores,
    features,
    temporal,
  };
}
