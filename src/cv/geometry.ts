import type { FingerAnalysis, LandmarkPoint } from '../types/gesture';

export const LANDMARK = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function subtract(a: LandmarkPoint, b: LandmarkPoint): LandmarkPoint {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function distance3D(a: LandmarkPoint, b: LandmarkPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.hypot(dx, dy, dz);
}

export function distance2D(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalizeVector(v: LandmarkPoint): LandmarkPoint {
  const mag = Math.hypot(v.x, v.y, v.z);
  if (mag < 1e-6) return { x: 0, y: 0, z: 0 };
  return { x: v.x / mag, y: v.y / mag, z: v.z / mag };
}

/**
 * Angle at vertex B formed by segments BA and BC in degrees [0..180].
 */
export function jointAngleDeg(
  a: LandmarkPoint,
  b: LandmarkPoint,
  c: LandmarkPoint,
): number {
  const ba = subtract(a, b);
  const bc = subtract(c, b);
  const magA = Math.hypot(ba.x, ba.y, ba.z);
  const magC = Math.hypot(bc.x, bc.y, bc.z);
  if (magA < 1e-6 || magC < 1e-6) return 0;
  const dot = (ba.x * bc.x + ba.y * bc.y + ba.z * bc.z) / (magA * magC);
  const clamped = Math.max(-1, Math.min(1, dot));
  return (Math.acos(clamped) * 180) / Math.PI;
}

/**
 * Translates landmarks relative to wrist (index 0), corrects for video aspect ratio,
 * and scales by palm size (wrist -> middle MCP) for camera-distance invariance.
 */
export function normalizeLandmarks(
  landmarks: LandmarkPoint[],
  aspectRatio = 1,
): { normalized: LandmarkPoint[]; palmSize: number } {
  if (landmarks.length < 21) {
    throw new Error(`Expected 21 hand landmarks, received ${landmarks.length}`);
  }

  const wrist = landmarks[LANDMARK.WRIST];
  const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;

  const midMcp = landmarks[LANDMARK.MIDDLE_MCP];
  const midDx = (midMcp.x - wrist.x) * safeAspect;
  const midDy = midMcp.y - wrist.y;
  const midDz = (midMcp.z - wrist.z) * safeAspect;
  const middleSpan = Math.hypot(midDx, midDy, midDz);

  const idxMcp = landmarks[LANDMARK.INDEX_MCP];
  const idxDx = (idxMcp.x - wrist.x) * safeAspect;
  const idxDy = idxMcp.y - wrist.y;
  const idxDz = (idxMcp.z - wrist.z) * safeAspect;
  const indexSpan = Math.hypot(idxDx, idxDy, idxDz);

  const palmSize = Math.max(middleSpan, indexSpan, 1e-4);
  const invPalm = 1 / palmSize;

  const normalized: LandmarkPoint[] = new Array(landmarks.length);
  for (let i = 0; i < landmarks.length; i++) {
    const pt = landmarks[i];
    normalized[i] = {
      x: (pt.x - wrist.x) * safeAspect * invPalm,
      y: (pt.y - wrist.y) * invPalm,
      z: (pt.z - wrist.z) * safeAspect * invPalm,
    };
  }

  return { normalized, palmSize };
}

function computeFingerExtension(
  norm: LandmarkPoint[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
): number {
  const wrist = norm[LANDMARK.WRIST];
  const mcp = norm[mcpIdx];
  const pip = norm[pipIdx];
  const dip = norm[dipIdx];
  const tip = norm[tipIdx];

  const pipAngle = jointAngleDeg(mcp, pip, dip);
  const dipAngle = jointAngleDeg(pip, dip, tip);
  const angleBlend = 0.65 * pipAngle + 0.35 * dipAngle;
  const angleScore = clamp01((angleBlend - 88) / (172 - 88));

  const dTip = distance3D(wrist, tip);
  const dPip = distance3D(wrist, pip);
  const dMcp = distance3D(wrist, mcp);

  const tipOverMcp = dTip / Math.max(dMcp, 0.25);
  const tipOverPip = dTip / Math.max(dPip, 0.25);

  const distScore = clamp01((tipOverMcp - 1.12) / (1.72 - 1.12));
  const pipRatioScore = clamp01((tipOverPip - 0.96) / (1.28 - 0.96));

  return clamp01(0.48 * angleScore + 0.34 * distScore + 0.18 * pipRatioScore);
}

function computeThumbFeatures(norm: LandmarkPoint[]) {
  const cmc = norm[LANDMARK.THUMB_CMC];
  const mcp = norm[LANDMARK.THUMB_MCP];
  const ip = norm[LANDMARK.THUMB_IP];
  const tip = norm[LANDMARK.THUMB_TIP];

  const mcpAngle = jointAngleDeg(cmc, mcp, ip);
  const ipAngle = jointAngleDeg(mcp, ip, tip);
  const angleScore = clamp01((0.45 * mcpAngle + 0.55 * ipAngle - 115) / (170 - 115));

  const distToIndexMcp = distance3D(tip, norm[LANDMARK.INDEX_MCP]);
  const distToMiddleMcp = distance3D(tip, norm[LANDMARK.MIDDLE_MCP]);
  const distToMiddlePip = distance3D(tip, norm[LANDMARK.MIDDLE_PIP]);
  const distToRingMcp = distance3D(tip, norm[LANDMARK.RING_MCP]);
  const minPalmClearance = Math.min(
    distToIndexMcp,
    distToMiddleMcp,
    distToMiddlePip,
    distToRingMcp,
  );
  const clearanceScore = clamp01((minPalmClearance - 0.62) / (1.12 - 0.62));

  const thumbLength = distance3D(cmc, tip);
  const lengthScore = clamp01((thumbLength - 0.72) / (1.25 - 0.72));

  const thumbExtension = clamp01(
    0.45 * angleScore + 0.4 * clearanceScore + 0.15 * lengthScore,
  );

  // Direction of thumb: blend MCP->TIP and CMC->TIP for stable orientation
  const dirMcpTip = normalizeVector(subtract(tip, mcp));
  const dirCmcTip = normalizeVector(subtract(tip, cmc));
  const blendedDir = normalizeVector({
    x: 0.65 * dirMcpTip.x + 0.35 * dirCmcTip.x,
    y: 0.65 * dirMcpTip.y + 0.35 * dirCmcTip.y,
    z: 0.65 * dirMcpTip.z + 0.35 * dirCmcTip.z,
  });

  // In image space, negative y is UPWARD.
  const thumbUpwardness = -blendedDir.y;

  const thumbToIndexPip = distance3D(tip, norm[LANDMARK.INDEX_PIP]);
  const thumbToMiddlePip = distance3D(tip, norm[LANDMARK.MIDDLE_PIP]);
  const thumbTuckScore = clamp01(
    Math.max(
      1 - thumbExtension,
      (0.88 - Math.min(thumbToIndexPip, thumbToMiddlePip)) / (0.88 - 0.25),
    ),
  );

  return {
    thumb: thumbExtension,
    thumbUpwardness,
    thumbClearance: minPalmClearance,
    thumbIndexGap: distToIndexMcp,
    thumbTuckScore,
  };
}

/**
 * Computes signed 2D palm winding scalar in [-1, 1] using the normalized cross product
 * of wrist->index_mcp and wrist->pinky_mcp (cross-product zero-crossing flips between
 * palm-facing and back-of-hand-facing views, inspired by Amey-Thakur/GESTURE-FX).
 */
export function computeSignedPalmWinding(norm: LandmarkPoint[]): number {
  const v1 = norm[LANDMARK.INDEX_MCP];
  const v2 = norm[LANDMARK.PINKY_MCP];
  const m1 = Math.hypot(v1.x, v1.y);
  const m2 = Math.hypot(v2.x, v2.y);
  if (m1 < 1e-5 || m2 < 1e-5) return 0;
  return (v1.x * v2.y - v1.y * v2.x) / (m1 * m2);
}

export function extractFingerAnalysis(
  landmarks: LandmarkPoint[],
  aspectRatio = 1,
  mirrored = false,
): { features: FingerAnalysis; normalized: LandmarkPoint[] } {
  const { normalized, palmSize } = normalizeLandmarks(landmarks, aspectRatio);
  const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;

  const index = computeFingerExtension(
    normalized,
    LANDMARK.INDEX_MCP,
    LANDMARK.INDEX_PIP,
    LANDMARK.INDEX_DIP,
    LANDMARK.INDEX_TIP,
  );
  const middle = computeFingerExtension(
    normalized,
    LANDMARK.MIDDLE_MCP,
    LANDMARK.MIDDLE_PIP,
    LANDMARK.MIDDLE_DIP,
    LANDMARK.MIDDLE_TIP,
  );
  const ring = computeFingerExtension(
    normalized,
    LANDMARK.RING_MCP,
    LANDMARK.RING_PIP,
    LANDMARK.RING_DIP,
    LANDMARK.RING_TIP,
  );
  const pinky = computeFingerExtension(
    normalized,
    LANDMARK.PINKY_MCP,
    LANDMARK.PINKY_PIP,
    LANDMARK.PINKY_DIP,
    LANDMARK.PINKY_TIP,
  );

  const {
    thumb,
    thumbUpwardness,
    thumbClearance,
    thumbIndexGap,
    thumbTuckScore,
  } = computeThumbFeatures(normalized);

  const thumbIndexPinchDist = distance3D(
    normalized[LANDMARK.THUMB_TIP],
    normalized[LANDMARK.INDEX_TIP],
  );
  const indexMiddleGap = distance3D(
    normalized[LANDMARK.INDEX_TIP],
    normalized[LANDMARK.MIDDLE_TIP],
  );
  const palmSpread = distance3D(
    normalized[LANDMARK.INDEX_MCP],
    normalized[LANDMARK.PINKY_MCP],
  );
  const palmDir = normalizeVector(normalized[LANDMARK.MIDDLE_MCP]);
  const palmUprightness = -palmDir.y;
  const palmSign = computeSignedPalmWinding(normalized);

  const rawIndexDir = normalizeVector(
    subtract(normalized[LANDMARK.INDEX_TIP], normalized[LANDMARK.INDEX_MCP]),
  );
  const indexDir: LandmarkPoint = {
    x: mirrored ? -rawIndexDir.x : rawIndexDir.x,
    y: rawIndexDir.y,
    z: rawIndexDir.z,
  };

  const rawTip = landmarks[LANDMARK.INDEX_TIP];
  const indexTip: LandmarkPoint = {
    x: (mirrored ? 1 - rawTip.x : rawTip.x) * safeAspect,
    y: rawTip.y,
    z: rawTip.z * safeAspect,
  };

  const wrist = landmarks[LANDMARK.WRIST];
  const midMcp = landmarks[LANDMARK.MIDDLE_MCP];
  const rawCenterX = (wrist.x + midMcp.x) * 0.5;
  const palmCenter: LandmarkPoint = {
    x: (mirrored ? 1 - rawCenterX : rawCenterX) * safeAspect,
    y: (wrist.y + midMcp.y) * 0.5,
    z: ((wrist.z + midMcp.z) * 0.5) * safeAspect,
  };

  const fourExtendedMin = Math.min(index, middle, ring, pinky);
  const fourExtendedAvg = (index + middle + ring + pinky) / 4;
  const openHandPoseScore =
    fourExtendedMin >= 0.52 && thumbIndexPinchDist > 0.48
      ? clamp01(0.55 * fourExtendedAvg + 0.45 * fourExtendedMin)
      : 0;

  const fourFoldedAvg =
    (clamp01(1 - index) +
      clamp01(1 - middle) +
      clamp01(1 - ring) +
      clamp01(1 - pinky)) /
    4;
  const fourFoldedMin = Math.min(
    clamp01(1 - index),
    clamp01(1 - middle),
    clamp01(1 - ring),
    clamp01(1 - pinky),
  );
  const closedFistPoseScore =
    index < 0.38 && middle < 0.38 && ring < 0.38 && pinky < 0.38
      ? clamp01(0.42 * fourFoldedAvg + 0.33 * fourFoldedMin + 0.25 * thumbTuckScore)
      : 0;

  return {
    normalized,
    features: {
      index,
      middle,
      ring,
      pinky,
      thumb,
      thumbUpwardness,
      thumbIndexPinchDist,
      thumbIndexGap,
      thumbClearance,
      thumbTuckScore,
      indexMiddleGap,
      palmSpread,
      palmUprightness,
      palmSign,
      palmSize,
      indexDir,
      indexTip,
      palmCenter,
      openHandPoseScore,
      closedFistPoseScore,
    },
  };
}

/**
 * Computes a translation- and scale-invariant pose difference metric in [0, ~1.5]
 * between two extracted hand feature snapshots. Used to distinguish minor tremor/drift
 * from an intentional gesture transition.
 */
export function computePoseDelta(a: FingerAnalysis, b: FingerAnalysis): number {
  const diffs = [
    Math.abs(a.thumb - b.thumb),
    Math.abs(a.index - b.index),
    Math.abs(a.middle - b.middle),
    Math.abs(a.ring - b.ring),
    Math.abs(a.pinky - b.pinky),
    Math.abs(a.thumbUpwardness - b.thumbUpwardness) * 0.55,
    Math.abs(a.palmUprightness - b.palmUprightness) * 0.55,
    Math.abs(a.thumbIndexPinchDist - b.thumbIndexPinchDist) * 0.6,
    Math.hypot(a.indexDir.x - b.indexDir.x, a.indexDir.y - b.indexDir.y) * 0.45,
  ];

  let maxDiff = 0;
  let sum = 0;
  for (let i = 0; i < diffs.length; i++) {
    const d = diffs[i];
    if (d > maxDiff) maxDiff = d;
    sum += d;
  }
  const meanDiff = sum / diffs.length;
  return 0.65 * maxDiff + 0.35 * meanDiff;
}
