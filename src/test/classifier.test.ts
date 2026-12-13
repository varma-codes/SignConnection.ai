import { describe, expect, it } from 'vitest';
import { classifyLandmarks } from '../cv/classifier';
import { extractFingerAnalysis } from '../cv/geometry';
import { TemporalMotionTracker } from '../cv/temporal';
import { GESTURE_BY_ID } from '../data/gestures';
import type { GestureId } from '../types/gesture';
import {
  makeOpenPalmLandmarks,
  makeStaticGestureLandmarks,
  makeUncertainPeaceSignLandmarks,
  mirrorHorizontally,
  scaleAndTranslate,
  warpForAspectRatio,
} from './landmarksFixtures';

const STATIC_GESTURE_IDS: Array<Exclude<GestureId, 'raised_hand'>> = [
  'thumbs_up',
  'thumbs_down',
  'open_palm',
  'ok_sign',
  'shaka',
  'index_up',
  'closed_fist',
];

describe('Gesture Classifier — All 8 Predefined Gestures', () => {
  it.each(STATIC_GESTURE_IDS)(
    'accurately classifies static gesture %s above its confidence threshold',
    (gestureId) => {
      const landmarks = makeStaticGestureLandmarks(gestureId);
      const result = classifyLandmarks(landmarks);
      expect(result.gestureId).toBe(gestureId);
      expect(result.confidence).toBeGreaterThanOrEqual(
        GESTURE_BY_ID[gestureId].confidenceThreshold,
      );
    },
  );

  it('recognizes mirrored (left vs right) hands identically for all static gestures', () => {
    for (const gestureId of STATIC_GESTURE_IDS) {
      const mirrored = mirrorHorizontally(makeStaticGestureLandmarks(gestureId));
      const result = classifyLandmarks(mirrored);
      expect(result.gestureId).toBe(gestureId);
    }
  });

  it('remains invariant across camera distances (far 0.55x vs close 1.65x) and screen positions', () => {
    for (const gestureId of STATIC_GESTURE_IDS) {
      const base = makeStaticGestureLandmarks(gestureId);
      const far = scaleAndTranslate(base, 0.55, 0.15, -0.1);
      const close = scaleAndTranslate(base, 1.65, -0.1, 0.05);

      expect(classifyLandmarks(far).gestureId).toBe(gestureId);
      expect(classifyLandmarks(close).gestureId).toBe(gestureId);
    }
  });

  it('handles 16:9 desktop and 9:16 mobile portrait aspect ratios accurately', () => {
    const aspectRatios = [16 / 9, 9 / 16];
    for (const aspect of aspectRatios) {
      for (const gestureId of STATIC_GESTURE_IDS) {
        const warped = warpForAspectRatio(
          makeStaticGestureLandmarks(gestureId),
          aspect,
        );
        const result = classifyLandmarks(warped, undefined, aspect);
        expect(result.gestureId).toBe(gestureId);
      }
    }
  });

  it('distinguishes stationary OPEN PALM (Stop) from waving RAISED HAND (Hello) without simultaneous triggers', () => {
    // 1. Stationary open palm over 600ms -> OPEN PALM
    const stationaryTracker = new TemporalMotionTracker();
    let lastTemporal = stationaryTracker.analyze();
    for (let i = 0; i <= 10; i++) {
      const lm = makeOpenPalmLandmarks(i % 2 === 0 ? 0.001 : -0.001);
      const { features } = extractFingerAnalysis(lm, 1);
      lastTemporal = stationaryTracker.push(lm, features.palmSize, i * 60, 1);
    }
    const stationaryResult = classifyLandmarks(
      makeOpenPalmLandmarks(0),
      lastTemporal,
    );
    expect(stationaryResult.gestureId).toBe('open_palm');
    expect(stationaryResult.scores.raised_hand).toBe(0);

    // 2. Waving open palm side-to-side -> RAISED HAND
    const waveTracker = new TemporalMotionTracker();
    const waveOffsets = [0, 0.07, 0.14, 0.06, -0.05, -0.13, -0.04, 0.08, 0.14];
    let waveTemporal = waveTracker.analyze();
    waveOffsets.forEach((dx, idx) => {
      const lm = makeOpenPalmLandmarks(dx);
      const { features } = extractFingerAnalysis(lm, 1);
      waveTemporal = waveTracker.push(lm, features.palmSize, idx * 80, 1);
    });
    const waveResult = classifyLandmarks(
      makeOpenPalmLandmarks(0.14),
      waveTemporal,
    );
    expect(waveResult.gestureId).toBe('raised_hand');
    expect(waveResult.scores.open_palm).toBe(0);
  });

  it('rejects unsupported or uncertain gestures instead of forcing a false match', () => {
    const peaceSign = makeUncertainPeaceSignLandmarks();
    const result = classifyLandmarks(peaceSign);
    expect(result.gestureId).toBeNull();
    expect(result.reason).toContain('Gesture not recognized');
  });
});
