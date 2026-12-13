import type { GestureId, LandmarkPoint } from '../types/gesture';

/**
 * Generates anatomically plausible 21-landmark hand coordinates (normalized 0..1 space,
 * y increasing downward) for deterministic computer-vision unit testing.
 */
function basePalm(): LandmarkPoint[] {
  // 0..20 placeholder initialized at wrist
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.72,
    z: 0,
  }));

  // Wrist (0)
  pts[0] = { x: 0.5, y: 0.75, z: 0 };
  // Thumb base
  pts[1] = { x: 0.44, y: 0.70, z: -0.02 };
  pts[2] = { x: 0.40, y: 0.63, z: -0.03 };
  // MCP knuckles for index, middle, ring, pinky
  pts[5] = { x: 0.43, y: 0.53, z: 0 };
  pts[9] = { x: 0.49, y: 0.51, z: 0 };
  pts[13] = { x: 0.55, y: 0.53, z: 0 };
  pts[17] = { x: 0.60, y: 0.56, z: 0 };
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
  // Curled sharply back toward lower palm/wrist
  pts[mcpIdx + 1] = { x: mcp.x, y: mcp.y - 0.03, z: -0.05 };
  pts[mcpIdx + 2] = { x: mcp.x, y: mcp.y + 0.04, z: -0.06 };
  pts[mcpIdx + 3] = { x: mcp.x, y: mcp.y + 0.09, z: -0.03 };
}

export function makeOpenPalmLandmarks(shiftX = 0): LandmarkPoint[] {
  const pts = basePalm();
  // Thumb extended outward-upward
  pts[3] = { x: 0.34, y: 0.56, z: -0.03 };
  pts[4] = { x: 0.29, y: 0.49, z: -0.04 };

  setExtendedFinger(pts, 5, -0.02, -0.08);
  setExtendedFinger(pts, 9, 0.0, -0.09);
  setExtendedFinger(pts, 13, 0.02, -0.085);
  setExtendedFinger(pts, 17, 0.035, -0.07);

  return pts.map((p) => ({ ...p, x: p.x + shiftX }));
}

export function makeThumbsUpLandmarks(): LandmarkPoint[] {
  // Sideways fist with thumb pointing straight upward
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  pts[0] = { x: 0.40, y: 0.62, z: 0 };
  // Thumb rising upward
  pts[1] = { x: 0.46, y: 0.53, z: -0.02 };
  pts[2] = { x: 0.49, y: 0.44, z: -0.02 };
  pts[3] = { x: 0.50, y: 0.34, z: -0.02 };
  pts[4] = { x: 0.50, y: 0.24, z: -0.02 };

  // Sideways curled fingers (index top -> pinky bottom)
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
  // Sideways fist with thumb pointing straight downward
  const pts: LandmarkPoint[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  pts[0] = { x: 0.40, y: 0.38, z: 0 };
  pts[1] = { x: 0.46, y: 0.46, z: -0.02 };
  pts[2] = { x: 0.49, y: 0.55, z: -0.02 };
  pts[3] = { x: 0.50, y: 0.65, z: -0.02 };
  pts[4] = { x: 0.50, y: 0.76, z: -0.02 };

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
  // Thumb and index tip meet in a circle
  pts[3] = { x: 0.39, y: 0.54, z: -0.03 };
  pts[4] = { x: 0.42, y: 0.47, z: -0.04 };

  // Index curved to touch thumb tip
  pts[6] = { x: 0.40, y: 0.45, z: -0.02 };
  pts[7] = { x: 0.40, y: 0.42, z: -0.03 };
  pts[8] = { x: 0.425, y: 0.465, z: -0.04 };

  // Middle, ring, pinky extended upward
  setExtendedFinger(pts, 9, 0.01, -0.09);
  setExtendedFinger(pts, 13, 0.025, -0.085);
  setExtendedFinger(pts, 17, 0.04, -0.07);

  return pts;
}

export function makeShakaLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  // Thumb extended out and up-left
  pts[3] = { x: 0.32, y: 0.56, z: -0.02 };
  pts[4] = { x: 0.25, y: 0.49, z: -0.02 };

  // Middle three fingers folded
  setFoldedFinger(pts, 5);
  setFoldedFinger(pts, 9);
  setFoldedFinger(pts, 13);

  // Pinky extended outward and up
  setExtendedFinger(pts, 17, 0.06, -0.06);
  return pts;
}

export function makeIndexUpLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  // Thumb tucked near index/middle palm
  pts[3] = { x: 0.46, y: 0.59, z: -0.04 };
  pts[4] = { x: 0.50, y: 0.56, z: -0.05 };

  // Index pointing straight up
  setExtendedFinger(pts, 5, 0.0, -0.09);

  // Middle, ring, pinky folded
  setFoldedFinger(pts, 9);
  setFoldedFinger(pts, 13);
  setFoldedFinger(pts, 17);

  return pts;
}

export function makeClosedFistLandmarks(): LandmarkPoint[] {
  const pts = basePalm();
  // Thumb tucked snugly across folded index/middle fingers
  pts[2] = { x: 0.43, y: 0.62, z: -0.04 };
  pts[3] = { x: 0.48, y: 0.58, z: -0.06 };
  pts[4] = { x: 0.54, y: 0.56, z: -0.06 };

  setFoldedFinger(pts, 5);
  setFoldedFinger(pts, 9);
  setFoldedFinger(pts, 13);
  setFoldedFinger(pts, 17);

  return pts;
}

export function makeUncertainPeaceSignLandmarks(): LandmarkPoint[] {
  // Index + Middle extended, Ring + Pinky folded (not among the 8 predefined gestures)
  const pts = basePalm();
  pts[3] = { x: 0.47, y: 0.60, z: -0.04 };
  pts[4] = { x: 0.52, y: 0.58, z: -0.05 };

  setExtendedFinger(pts, 5, -0.02, -0.09);
  setExtendedFinger(pts, 9, 0.02, -0.09);
  setFoldedFinger(pts, 13);
  setFoldedFinger(pts, 17);

  return pts;
}

export function makeStaticGestureLandmarks(
  id: Exclude<GestureId, 'raised_hand'>,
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
  // Simulates how MediaPipe normalizes x in [0..width] and y in [0..height]
  return landmarks.map((pt) => ({
    x: 0.5 + (pt.x - 0.5) / aspectRatio,
    y: pt.y,
    z: pt.z / aspectRatio,
  }));
}
