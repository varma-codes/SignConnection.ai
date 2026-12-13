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

  const aspectCorrected = landmarks.map((pt) => ({
    x: (pt.x - wrist.x) * safeAspect,
    y: pt.y - wrist.y,
    z: (pt.z - wrist.z) * safeAspect,
  }));

  const middleSpan = distance3D(
    aspectCorrected[LANDMARK.WRIST],
    aspectCorrected[LANDMARK.MIDDLE_MCP],
  );
  const indexSpan = distance3D(
    aspectCorrected[LANDMARK.WRIST],
    aspectCorrected[LANDMARK.INDEX_MCP],
  );
  const palmSize = Math.max(middleSpan, indexSpan, 1e-4);

  const normalized = aspectCorrected.map((pt) => ({
    x: pt.x / palmSize,
    y: pt.y / palmSize,
    z: pt.z / palmSize,
  }));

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
  const minPalmClearance = Math.min(distToIndexMcp, distToMiddleMcp, distToMiddlePip);
  const clearanceScore = clamp01((minPalmClearance - 0.62) / (1.12 - 0.62));

  const thumbLength = distance3D(cmc, tip);
  const lengthScore = clamp01((thumbLength - 0.72) / (1.25 - 0.72));

  const thumbExtension = clamp01(
    0.45 * angleScore + 0.40 * clearanceScore + 0.15 * lengthScore,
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

  return {
    thumb: thumbExtension,
    thumbUpwardness,
  };
}

export function extractFingerAnalysis(
  landmarks: LandmarkPoint[],
  aspectRatio = 1,
): { features: FingerAnalysis; normalized: LandmarkPoint[] } {
  const { normalized, palmSize } = normalizeLandmarks(landmarks, aspectRatio);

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

  const { thumb, thumbUpwardness } = computeThumbFeatures(normalized);
  const thumbIndexPinchDist = distance3D(
    normalized[LANDMARK.THUMB_TIP],
    normalized[LANDMARK.INDEX_TIP],
  );
  const palmSpread = distance3D(
    normalized[LANDMARK.INDEX_MCP],
    normalized[LANDMARK.PINKY_MCP],
  );
  const palmDir = normalizeVector(normalized[LANDMARK.MIDDLE_MCP]);
  const palmUprightness = -palmDir.y;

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
      palmSpread,
      palmUprightness,
      palmSize,
    },
  };
}
