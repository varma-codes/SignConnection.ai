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

/**
 * Draws hand skeleton and 21 landmark nodes on a canvas sized to the video container,
 * accurately accounting for CSS object-cover / object-contain and horizontal mirroring.
 */
export function drawHandLandmarks(
  canvas: HTMLCanvasElement,
  hands: LandmarkPoint[][],
  options: DrawOptions = {},
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const displayWidth = canvas.clientWidth || canvas.width;
  const displayHeight = canvas.clientHeight || canvas.height;
  if (displayWidth === 0 || displayHeight === 0) return;

  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = displayWidth;
    canvas.height = displayHeight;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (hands.length === 0) return;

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

  const project = (pt: LandmarkPoint) => {
    const nx = options.mirrored ? 1 - pt.x : pt.x;
    return {
      x: offsetX + nx * renderedWidth,
      y: offsetY + pt.y * renderedHeight,
    };
  };

  const lineColor = options.highlightColor ?? '#38bdf8';
  const dotColor = options.pointColor ?? '#14b8a6';

  hands.forEach((landmarks, handIdx) => {
    const isWarningMulti = hands.length > 1 && handIdx > 0;

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = isWarningMulti ? '#f59e0b' : lineColor;

    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const a = landmarks[startIdx];
      const b = landmarks[endIdx];
      if (!a || !b) continue;
      const pa = project(a);
      const pb = project(b);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    landmarks.forEach((pt, idx) => {
      const p = project(pt);
      const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isTip ? 5.5 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#ffffff' : isWarningMulti ? '#f59e0b' : dotColor;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isWarningMulti ? '#b45309' : '#0369a1';
      ctx.stroke();
    });
  });
}
