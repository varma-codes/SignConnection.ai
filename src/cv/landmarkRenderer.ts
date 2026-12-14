import type { LandmarkPoint } from '../types/gesture';

export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

interface DrawOptions {
  mirrored?: boolean;
  highlightColor?: string;
  pointColor?: string;
  videoWidth?: number;
  videoHeight?: number;
  objectFit?: 'cover' | 'contain';
}

const canvasStateCache = new WeakMap<
  HTMLCanvasElement,
  { width: number; height: number; empty: boolean }
>();

/**
 * Clears the landmark overlay canvas only if it is not already empty.
 */
export function clearHandLandmarks(canvas: HTMLCanvasElement): void {
  const cached = canvasStateCache.get(canvas);
  if (cached?.empty) return;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  canvasStateCache.set(canvas, {
    width: canvas.width,
    height: canvas.height,
    empty: true,
  });
}

/**
 * Draws hand skeleton and 21 landmark nodes on a canvas sized to the video container,
 * accurately accounting for CSS object-cover / object-contain and horizontal mirroring.
 */
export function drawHandLandmarks(
  canvas: HTMLCanvasElement,
  hands: LandmarkPoint[][],
  options: DrawOptions = {},
): void {
  const cached = canvasStateCache.get(canvas);
  if (hands.length === 0) {
    clearHandLandmarks(canvas);
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const displayWidth = canvas.clientWidth || canvas.width;
  const displayHeight = canvas.clientHeight || canvas.height;
  if (displayWidth === 0 || displayHeight === 0) return;

  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = displayWidth;
    canvas.height = displayHeight;
  } else if (!cached?.empty) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  const vw = options.videoWidth || canvas.width;
  const vh = options.videoHeight || canvas.height;
  const fit = options.objectFit ?? 'cover';

  const scale =
    fit === 'cover'
      ? Math.max(canvas.width / vw, canvas.height / vh)
      : Math.min(canvas.width / vw, canvas.height / vh);

  const renderedWidth = vw * scale;
  const renderedHeight = vh * scale;
  const offsetX = (canvas.width - renderedWidth) / 2;
  const offsetY = (canvas.height - renderedHeight) / 2;

  const lineColor = options.highlightColor ?? '#38bdf8';
  const dotColor = options.pointColor ?? '#14b8a6';
  const mirrored = Boolean(options.mirrored);

  hands.forEach((landmarks, handIdx) => {
    const isWarningMulti = hands.length > 1 && handIdx > 0;
    const projectedX = new Float32Array(landmarks.length);
    const projectedY = new Float32Array(landmarks.length);
    for (let i = 0; i < landmarks.length; i++) {
      const pt = landmarks[i];
      const nx = mirrored ? 1 - pt.x : pt.x;
      projectedX[i] = offsetX + nx * renderedWidth;
      projectedY[i] = offsetY + pt.y * renderedHeight;
    }

    // Batch all bone segments into a single stroke path per hand
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = isWarningMulti ? '#f59e0b' : lineColor;
    ctx.beginPath();
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      if (startIdx >= landmarks.length || endIdx >= landmarks.length) continue;
      ctx.moveTo(projectedX[startIdx], projectedY[startIdx]);
      ctx.lineTo(projectedX[endIdx], projectedY[endIdx]);
    }
    ctx.stroke();

    for (let idx = 0; idx < landmarks.length; idx++) {
      const px = projectedX[idx];
      const py = projectedY[idx];
      const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
      ctx.beginPath();
      ctx.arc(px, py, isTip ? 5.5 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#ffffff' : isWarningMulti ? '#f59e0b' : dotColor;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isWarningMulti ? '#b45309' : '#0369a1';
      ctx.stroke();
    }
  });

  canvasStateCache.set(canvas, {
    width: canvas.width,
    height: canvas.height,
    empty: false,
  });
}
