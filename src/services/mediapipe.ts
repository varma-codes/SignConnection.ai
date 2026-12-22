import {
  FilesetResolver,
  HandLandmarker,
  type HandLandmarkerResult,
} from '@mediapipe/tasks-vision';

const BASE_URL = import.meta.env.BASE_URL || '/';

const DEFAULT_LOCAL_WASM =
  import.meta.env.VITE_MEDIAPIPE_WASM_PATH || `${BASE_URL}mediapipe/wasm`;
const FALLBACK_CDN_WASM =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';

const DEFAULT_LOCAL_MODEL =
  import.meta.env.VITE_HAND_LANDMARKER_MODEL_PATH || `${BASE_URL}models/hand_landmarker.task`;
const FALLBACK_CDN_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let landmarkerInstance: HandLandmarker | null = null;
let initializationPromise: Promise<HandLandmarker> | null = null;
let lastVideoTimestamp = -1;

async function createWithPaths(
  wasmPath: string,
  modelPath: string,
  delegate: 'GPU' | 'CPU',
): Promise<HandLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(wasmPath);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: modelPath,
      delegate,
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.52,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

export function isHandLandmarkerReady(): boolean {
  return landmarkerInstance !== null;
}

/**
 * Starts loading MediaPipe HandLandmarker in the background so it is warm
 * before or alongside camera permission/startup. Safe to call repeatedly.
 */
export function preloadHandLandmarker(): void {
  if (landmarkerInstance || initializationPromise) return;
  void getHandLandmarker().catch(() => {
    // Errors are surfaced cleanly when active detection requests the instance
  });
}

/**
 * Loads MediaPipe HandLandmarker using local bundled WASM + model assets first,
 * falling back across CPU delegate and official CDN mirrors if local files are missing.
 */
export async function getHandLandmarker(): Promise<HandLandmarker> {
  if (landmarkerInstance) {
    return landmarkerInstance;
  }
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    const attempts: Array<{ wasm: string; model: string; delegate: 'GPU' | 'CPU' }> = [
      { wasm: DEFAULT_LOCAL_WASM, model: DEFAULT_LOCAL_MODEL, delegate: 'GPU' },
      { wasm: DEFAULT_LOCAL_WASM, model: DEFAULT_LOCAL_MODEL, delegate: 'CPU' },
      { wasm: FALLBACK_CDN_WASM, model: FALLBACK_CDN_MODEL, delegate: 'GPU' },
      { wasm: FALLBACK_CDN_WASM, model: FALLBACK_CDN_MODEL, delegate: 'CPU' },
    ];

    let lastError: unknown = null;

    for (const attempt of attempts) {
      try {
        const instance = await createWithPaths(
          attempt.wasm,
          attempt.model,
          attempt.delegate,
        );
        landmarkerInstance = instance;
        return instance;
      } catch (err) {
        lastError = err;
      }
    }

    initializationPromise = null;
    throw new Error(
      lastError instanceof Error
        ? `Unable to initialize hand tracking model: ${lastError.message}`
        : 'Unable to initialize hand tracking model.',
    );
  })();

  return initializationPromise;
}

export function detectHandsOnVideoFrame(
  landmarker: HandLandmarker,
  video: HTMLVideoElement,
  timestampMs: number,
): HandLandmarkerResult | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  // MediaPipe requires strictly monotonically increasing timestamps for VIDEO mode
  const safeTimestamp =
    timestampMs > lastVideoTimestamp ? timestampMs : lastVideoTimestamp + 1;
  lastVideoTimestamp = safeTimestamp;

  try {
    return landmarker.detectForVideo(video, safeTimestamp);
  } catch {
    // Gracefully absorb transient frame-read glitches during mobile camera switching or rotation
    return null;
  }
}

export function disposeHandLandmarker(): void {
  if (landmarkerInstance) {
    try {
      landmarkerInstance.close();
    } catch {
      // Ignore cleanup failures
    }
    landmarkerInstance = null;
  }
  initializationPromise = null;
  lastVideoTimestamp = -1;
}
