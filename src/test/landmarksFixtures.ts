import { synthesizePoseFromConditions } from '../cv/validation';
import { GESTURE_BY_ID } from '../data/gestures';
import type { BuiltinGestureId, LandmarkPoint } from '../types/gesture';

function basePalm(): LandmarkPoint[] {
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.72,
    z: 0,
  }));

  pts[0] = { x: 0.5, y: 0.75, z: 0 };
  pts[1] = { x: 0.44, y: 0.7, z: -0.02 };
  pts[2] = { x: 0.4, y: 0.63, z: -0.03 };
  pts[5] = { x: 0.43, y: 0.53, z: 0 };
  pts[9] = { x: 0.49, y: 0.51, z: 0 };
  pts[13] = { x: 0.55, y: 0.53, z: 0 };
  pts[17] = { x: 0.6, y: 0.56, z: 0 };
  return pts;
}

function setExtendedFinger(
  pts: LandmarkPoint[],
  mcpIdx: number,
  dxPerSeg: number,
  dyPerSeg: number,
): void {
  const mcp = pts[mcpIdx];
  pts[mcpIdx + 1] = {
    x: mcp.x + dxPerSeg,
    y: mcp.y + dyPerSeg,
    z: mcp.z,
  };
  pts[mcpIdx + 2] = {
    x: mcp.x + dxPerSeg * 1.75,
    y: mcp.y + dyPerSeg * 1.75,
    z: mcp.z,
  };
  pts[mcpIdx + 3] = {
    x: mcp.x + dxPerSeg * 2.45,
    y: mcp.y + dyPerSeg * 2.45,
    z: mcp.z,
  };
}

function setFoldedFinger(pts: LandmarkPoint[], mcpIdx: number): void {
  const mcp = pts[mcpIdx];
  pts[mcpIdx + 1] = { x: mcp.x, y: mcp.y - 0.03, z: -0.05 };
  pts[mcpIdx + 2] = { x: mcp.x, y: mcp.y + 0.04, z: -0.06 };
  pts[mcpIdx + 3] = { x: mcp.x, y: mcp.y + 0.09, z: -0.03 };
}

export function makeOpenPalmLandmarks(
  shiftX = 0,
  shiftY = 0,
): LandmarkPoint[] {
  const pts = basePalm();
  pts[3] = { x: 0.34, y: 0.56, z: -0.03 };
  pts[4] = { x: 0.29, y: 0.49, z: -0.04 };

  setExtendedFinger(pts, 5, -0.02, -0.08);
  setExtendedFinger(pts, 9, 0.0, -0.09);
  setExtendedFinger(pts, 13, 0.02, -0.085);
  setExtendedFinger(pts, 17, 0.035, -0.07);

  return pts.map((p) => ({ ...p, x: p.x + shiftX, y: p.y + shiftY }));
}

export function makeThumbsUpLandmarks(): LandmarkPoint[] {
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  pts[0] = { x: 0.4, y: 0.62, z: 0 };
  pts[1] = { x: 0.46, y: 0.53, z: -0.02 };
  pts[2] = { x: 0.49, y: 0.44, z: -0.02 };
  pts[3] = { x: 0.5, y: 0.34, z: -0.02 };
  pts[4] = { x: 0.5, y: 0.24, z: -0.02 };

  const knuckleYs = [0.51, 0.57, 0.63, 0.69];
  const mcpIndices = [5, 9, 13, 17];
  mcpIndices.forEach((mcp, idx) => {
    const y = knuckleYs[idx];
    pts[mcp] = { x: 0.58, y, z: 0 };
    pts[mcp + 1] = { x: 0.65, y, z: -0.03 };
    pts[mcp + 2] = { x: 0.59, y: y + 0.015, z: -0.05 };
    pts[mcp + 3] = { x: 0.53, y: y + 0.01, z: -0.04 };
  });

  return pts;
}

export function makeThumbsDownLandmarks(): LandmarkPoint[] {
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  pts[0] = { x: 0.4, y: 0.38, z: 0 };
  pts[1] = { x: 0.46, y: 0.46, z: -0.02 };
  pts[2] = { x: 0.49, y: 0.55, z: -0.02 };
  pts[3] = { x: 0.5, y: 0.65, z: -0.02 };
  pts[4] = { x: 0.5, y: 0.76, z: -0.02 };

  const knuckleYs = [0.49, 0.43, 0.37, 0.31];
  const mcpIndices = [5, 9, 13, 17];
  mcpIndices.forEach((mcp, idx) => {
    const y = knuckleYs[idx];
    pts[mcp] = { x: 0.58, y, z: 0 };
    pts[mcp + 1] = { x: 0.65, y, z: -0.03 };
    pts[mcp + 2] = { x: 0.59, y: y - 0.015, z: -0.05 };
    pts[mcp + 3] = { x: 0.53, y: y - 0.01, z: -0.04 };
  });

  return pts;
}

export function makeOkSignLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  pts[3] = { x: 0.39, y: 0.54, z: -0.03 };
  pts[4] = { x: 0.42, y: 0.47, z: -0.04 };

  pts[6] = { x: 0.4, y: 0.45, z: -0.02 };
  pts[7] = { x: 0.4, y: 0.42, z: -0.03 };
  pts[8] = { x: 0.425, y: 0.465, z: -0.04 };

  setExtendedFinger(pts, 9, 0.01, -0.09);
  setExtendedFinger(pts, 13, 0.025, -0.085);
  setExtendedFinger(pts, 17, 0.04, -0.07);

  return pts;
}

export function makeShakaLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  pts[3] = { x: 0.32, y: 0.56, z: -0.02 };
  pts[4] = { x: 0.25, y: 0.49, z: -0.02 };

  setFoldedFinger(pts, 5);
  setFoldedFinger(pts, 9);
  setFoldedFinger(pts, 13);

  setExtendedFinger(pts, 17, 0.06, -0.06);
  return pts;
}

export function makeIndexUpLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  pts[3] = { x: 0.46, y: 0.59, z: -0.04 };
  pts[4] = { x: 0.5, y: 0.56, z: -0.05 };

  setExtendedFinger(pts, 5, 0.0, -0.09);

  setFoldedFinger(pts, 9);
  setFoldedFinger(pts, 13);
  setFoldedFinger(pts, 17);

  return pts;
}

export function makeClosedFistLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  pts[2] = { x: 0.43, y: 0.62, z: -0.04 };
  pts[3] = { x: 0.48, y: 0.58, z: -0.06 };
  pts[4] = { x: 0.54, y: 0.56, z: -0.06 };

  setFoldedFinger(pts, 5);
  setFoldedFinger(pts, 9);
  setFoldedFinger(pts, 13);
  setFoldedFinger(pts, 17);

  return pts;
}

export function makePeaceSignLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  pts[3] = { x: 0.47, y: 0.6, z: -0.04 };
  pts[4] = { x: 0.52, y: 0.58, z: -0.05 };

  setExtendedFinger(pts, 5, -0.025, -0.09);
  setExtendedFinger(pts, 9, 0.025, -0.09);
  setFoldedFinger(pts, 13);
  setFoldedFinger(pts, 17);

  return pts;
}

/**
 * Generates an unsupported hand posture (middle & ring extended, index & pinky folded)
 * that does not match any supported communication gesture.
 */
export function makeUnsupportedHandLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  pts[3] = { x: 0.47, y: 0.6, z: -0.04 };
  pts[4] = { x: 0.52, y: 0.58, z: -0.05 };

  setFoldedFinger(pts, 5);
  setExtendedFinger(pts, 9, 0.0, -0.09);
  setExtendedFinger(pts, 13, 0.02, -0.085);
  setFoldedFinger(pts, 17);

  return pts;
}

/**
 * Generates a half-curled ambiguous thumb position between Open Palm and Four Fingers.
 */
export function makeAmbiguousThumbFourFingersLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  // Thumb halfway out (neither clearly tucked <= 0.36 nor clearly extended >= 0.44)
  pts[2] = { x: 0.4, y: 0.62, z: -0.03 };
  pts[3] = { x: 0.39, y: 0.57, z: -0.04 };
  pts[4] = { x: 0.39, y: 0.54, z: -0.04 };

  setExtendedFinger(pts, 5, -0.02, -0.08);
  setExtendedFinger(pts, 9, 0.0, -0.09);
  setExtendedFinger(pts, 13, 0.02, -0.085);
  setExtendedFinger(pts, 17, 0.035, -0.07);
  return pts;
}

export function makeStaticGestureLandmarks(
  id: Exclude<
    BuiltinGestureId,
    | 'raised_hand'
    | 'palm_flip_goodbye'
    | 'beckon_come'
    | 'index_circle'
    | 'swipe_up'
    | 'swipe_down'
    | 'palm_push'
    | 'emergency_sos'
    | 'two_hand_heart'
    | 'two_hand_timeout'
    | 'cheek_tired'
    | 'swipe_left_undo'
  >,
): LandmarkPoint[] {
  switch (id) {
    case 'thumbs_up':
      return makeThumbsUpLandmarks();
    case 'thumbs_down':
      return makeThumbsDownLandmarks();
    case 'open_palm':
      return makeOpenPalmLandmarks();
    case 'ok_sign':
      return makeOkSignLandmarks();
    case 'shaka':
      return makeShakaLandmarks();
    case 'index_up':
      return makeIndexUpLandmarks();
    case 'closed_fist':
      return makeClosedFistLandmarks();
    case 'v_sign':
      return makePeaceSignLandmarks();
    default:
      return synthesizePoseFromConditions(GESTURE_BY_ID[id]);
  }
}

export function mirrorHorizontally(landmarks: LandmarkPoint[]): LandmarkPoint[] {
  return landmarks.map((pt) => ({ ...pt, x: 1 - pt.x }));
}

export function scaleAndTranslate(
  landmarks: LandmarkPoint[],
  scale: number,
  offsetX = 0,
  offsetY = 0,
): LandmarkPoint[] {
  const anchor = landmarks[0];
  return landmarks.map((pt) => ({
    x: anchor.x + (pt.x - anchor.x) * scale + offsetX,
    y: anchor.y + (pt.y - anchor.y) * scale + offsetY,
    z: pt.z * scale,
  }));
}

export function warpForAspectRatio(
  landmarks: LandmarkPoint[],
  aspectRatio: number,
): LandmarkPoint[] {
  return landmarks.map((pt) => ({
    x: 0.5 + (pt.x - 0.5) / aspectRatio,
    y: pt.y,
    z: pt.z / aspectRatio,
  }));
}
