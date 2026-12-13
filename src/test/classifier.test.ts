import { describe, expect, it } from 'vitest';
import { classifyLandmarks } from '../cv/classifier';
import { extractFingerAnalysis } from '../cv/geometry';
import { TemporalMotionTracker } from '../cv/temporal';
import {
  ACTIVE_BUILTIN_GESTURES,
  GESTURE_BY_ID,
  PROPOSED_UNSUPPORTED_GESTURES,
} from '../data/gestures';
import type { BuiltinGestureId } from '../types/gesture';
import {
  makeAmbiguousThumbFourFingersLandmarks,
  makeClosedFistLandmarks,
  makeIndexUpLandmarks,
  makeOpenPalmLandmarks,
  makeStaticGestureLandmarks,
  makeUnsupportedHandLandmarks,
  mirrorHorizontally,
  scaleAndTranslate,
  warpForAspectRatio,
} from './landmarksFixtures';

const CORE_STATIC_GESTURE_IDS: Array<
  Exclude<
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
  >
> = [
  'thumbs_up',
  'thumbs_down',
  'open_palm',
  'ok_sign',
  'shaka',
  'index_up',
  'closed_fist',
];

const ALL_STATIC_GESTURE_IDS: typeof CORE_STATIC_GESTURE_IDS = [
  ...CORE_STATIC_GESTURE_IDS,
  'v_sign',
  'pinch_sorry',
  'ily_help',
  'l_water',
  'three_food',
  'four_break',
  'three_sit',
  'pinky_outside',
  'point_left',
  'point_right',
  'point_down',
  'horns_alert',
  'palm_inverted_alert',
];

const SYMMETRIC_STATIC_IDS = ALL_STATIC_GESTURE_IDS.filter(
  (id) => id !== 'point_left' && id !== 'point_right',
);

describe('Gesture Classifier — Expanded 28-Gesture Engine & Disambiguation', () => {
  it.each(ALL_STATIC_GESTURE_IDS)(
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

  it('recognizes mirrored (left vs right) hands identically for all non-lateral static gestures', () => {
    for (const gestureId of SYMMETRIC_STATIC_IDS) {
      const mirrored = mirrorHorizontally(makeStaticGestureLandmarks(gestureId));
      const result = classifyLandmarks(mirrored);
      expect(result.gestureId).toBe(gestureId);
    }
  });

  it('handles mirrored selfie view cleanly for directional Point Left and Point Right', () => {
    const rawPointLeft = makeStaticGestureLandmarks('point_left');
    const rawPointRight = makeStaticGestureLandmarks('point_right');

    expect(
      classifyLandmarks(rawPointLeft, undefined, 1, { mirrored: false }).gestureId,
    ).toBe('point_left');
    expect(
      classifyLandmarks(rawPointRight, undefined, 1, { mirrored: false }).gestureId,
    ).toBe('point_right');

    // In mirrored selfie mode, raw camera coords flip on screen
    expect(
      classifyLandmarks(mirrorHorizontally(rawPointLeft), undefined, 1, {
        mirrored: true,
      }).gestureId,
    ).toBe('point_left');
    expect(
      classifyLandmarks(mirrorHorizontally(rawPointRight), undefined, 1, {
        mirrored: true,
      }).gestureId,
    ).toBe('point_right');
  });

  it('remains invariant across camera distances (far 0.55x vs close 1.65x) and screen positions', () => {
    for (const gestureId of ALL_STATIC_GESTURE_IDS) {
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
      for (const gestureId of ALL_STATIC_GESTURE_IDS) {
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
    const stationaryTracker = new TemporalMotionTracker();
    let lastTemporal = stationaryTracker.analyze();
    for (let i = 0; i <= 10; i++) {
      const lm = makeOpenPalmLandmarks(i % 2 === 0 ? 0.001 : -0.001);
      const { features } = extractFingerAnalysis(lm, 1);
      lastTemporal = stationaryTracker.push(lm, features.palmSize, i * 60, 1, features);
    }
    const stationaryResult = classifyLandmarks(
      makeOpenPalmLandmarks(0),
      lastTemporal,
    );
    expect(stationaryResult.gestureId).toBe('open_palm');
    expect(stationaryResult.scores.raised_hand).toBe(0);

    const waveTracker = new TemporalMotionTracker();
    const waveOffsets = [0, 0.07, 0.14, 0.06, -0.05, -0.13, -0.04, 0.08, 0.14];
    let waveTemporal = waveTracker.analyze();
    waveOffsets.forEach((dx, idx) => {
      const lm = makeOpenPalmLandmarks(dx);
      const { features } = extractFingerAnalysis(lm, 1);
      waveTemporal = waveTracker.push(lm, features.palmSize, idx * 80, 1, features);
    });
    const waveResult = classifyLandmarks(
      makeOpenPalmLandmarks(0.14),
      waveTemporal,
    );
    expect(waveResult.gestureId).toBe('raised_hand');
    expect(waveResult.scores.open_palm).toBe(0);
  });

  it('recognizes dynamic Emergency SOS open-close pulse while suppressing static Open Palm and Closed Fist', () => {
    const tracker = new TemporalMotionTracker();
    const openLm = makeOpenPalmLandmarks();
    const fistLm = makeClosedFistLandmarks();
    const seq = [openLm, openLm, fistLm, fistLm, openLm, openLm, fistLm, fistLm];

    let temporal = tracker.analyze();
    seq.forEach((lm, idx) => {
      const { features } = extractFingerAnalysis(lm, 1);
      temporal = tracker.push(lm, features.palmSize, idx * 140, 1, features);
    });

    const result = classifyLandmarks(fistLm, temporal);
    expect(result.gestureId).toBe('emergency_sos');
    expect(result.scores.open_palm).toBe(0);
    expect(result.scores.closed_fist).toBe(0);
  });

  it('recognizes dynamic Swipe Up, Swipe Down, and Palm Push without firing Open Palm', () => {
    // Swipe Up
    const upTracker = new TemporalMotionTracker();
    let upTemporal = upTracker.analyze();
    [0.16, 0.08, 0, -0.09, -0.18, -0.26].forEach((dy, idx) => {
      const lm = makeOpenPalmLandmarks(0, dy);
      const { features } = extractFingerAnalysis(lm, 1);
      upTemporal = upTracker.push(lm, features.palmSize, idx * 70, 1, features);
    });
    const upRes = classifyLandmarks(makeOpenPalmLandmarks(0, -0.26), upTemporal);
    expect(upRes.gestureId).toBe('swipe_up');
    expect(upRes.scores.open_palm).toBe(0);

    // Swipe Down
    const downTracker = new TemporalMotionTracker();
    let downTemporal = downTracker.analyze();
    [-0.16, -0.08, 0, 0.09, 0.18, 0.26].forEach((dy, idx) => {
      const lm = makeOpenPalmLandmarks(0, dy);
      const { features } = extractFingerAnalysis(lm, 1);
      downTemporal = downTracker.push(lm, features.palmSize, idx * 70, 1, features);
    });
    const downRes = classifyLandmarks(makeOpenPalmLandmarks(0, 0.26), downTemporal);
    expect(downRes.gestureId).toBe('swipe_down');
    expect(downRes.scores.open_palm).toBe(0);

    // Palm Push Forward
    const pushTracker = new TemporalMotionTracker();
    let pushTemporal = pushTracker.analyze();
    let lastPushLm = makeOpenPalmLandmarks();
    [0.82, 0.85, 0.92, 1.02, 1.12, 1.22].forEach((s, idx) => {
      lastPushLm = scaleAndTranslate(makeOpenPalmLandmarks(), s);
      const { features } = extractFingerAnalysis(lastPushLm, 1);
      pushTemporal = pushTracker.push(lastPushLm, features.palmSize, idx * 80, 1, features);
    });
    const pushRes = classifyLandmarks(lastPushLm, pushTemporal);
    expect(pushRes.gestureId).toBe('palm_push');
    expect(pushRes.scores.open_palm).toBe(0);
  });

  it('recognizes dynamic Beckon Come, Index Circle, and Palm Flip Goodbye', () => {
    // Beckon Come
    const beckonTracker = new TemporalMotionTracker();
    const ext = makeIndexUpLandmarks();
    const curl = makeClosedFistLandmarks();
    let beckonTemporal = beckonTracker.analyze();
    [ext, ext, curl, curl, ext, ext].forEach((lm, idx) => {
      const { features } = extractFingerAnalysis(lm, 1);
      beckonTemporal = beckonTracker.push(lm, features.palmSize, idx * 140, 1, features);
    });
    const beckonRes = classifyLandmarks(ext, beckonTemporal);
    expect(beckonRes.gestureId).toBe('beckon_come');
    expect(beckonRes.scores.index_up).toBe(0);

    // Index Circle
    const circleTracker = new TemporalMotionTracker();
    const baseIdx = makeIndexUpLandmarks();
    let circleTemporal = circleTracker.analyze();
    let lastCircleLm = baseIdx;
    for (let i = 0; i < 10; i++) {
      const theta = (i / 9) * Math.PI * 1.75;
      lastCircleLm = baseIdx.map((pt, idx) =>
        idx === 8
          ? { ...pt, x: pt.x + Math.cos(theta) * 0.09, y: pt.y + Math.sin(theta) * 0.09 }
          : pt,
      );
      const { features } = extractFingerAnalysis(lastCircleLm, 1);
      circleTemporal = circleTracker.push(lastCircleLm, features.palmSize, i * 90, 1, features);
    }
    const circleRes = classifyLandmarks(lastCircleLm, circleTemporal);
    expect(circleRes.gestureId).toBe('index_circle');
    expect(circleRes.scores.index_up).toBe(0);

    // Palm Flip Goodbye
    const flipTracker = new TemporalMotionTracker();
    const front = makeOpenPalmLandmarks();
    const edge = front.map((pt, idx) =>
      idx === 5 || idx === 17 ? { ...pt, x: 0.5 } : pt,
    );
    const back = mirrorHorizontally(front);
    let flipTemporal = flipTracker.analyze();
    [front, front, front, edge, back, back].forEach((lm, idx) => {
      const { features } = extractFingerAnalysis(lm, 1);
      flipTemporal = flipTracker.push(lm, features.palmSize, idx * 70, 1, features);
    });
    const flipRes = classifyLandmarks(back, flipTemporal);
    expect(flipRes.gestureId).toBe('palm_flip_goodbye');
    expect(flipRes.scores.open_palm).toBe(0);
  });

  it('rejects unsupported poses and uncertain deadzone postures instead of forcing a false match', () => {
    const unsupported = makeUnsupportedHandLandmarks();
    const unsupportedRes = classifyLandmarks(unsupported);
    expect(unsupportedRes.gestureId).toBeNull();
    expect(unsupportedRes.reason).toContain('Gesture not recognized');

    const ambiguousThumb = makeAmbiguousThumbFourFingersLandmarks();
    const ambRes = classifyLandmarks(ambiguousThumb);
    expect(ambRes.gestureId).toBeNull();
  });

  it('keeps proposed/not-yet-supported experimental gestures inactive and unscoreable', () => {
    expect(ACTIVE_BUILTIN_GESTURES).toHaveLength(28);
    expect(PROPOSED_UNSUPPORTED_GESTURES).toHaveLength(4);
    for (const exp of PROPOSED_UNSUPPORTED_GESTURES) {
      expect(exp.active).toBe(false);
      expect(exp.testingStatus).toBe('not_supported');
    }
  });

  it('maintains 0% cross-gesture confusion across all 20 static gestures and rejects single-frame dynamic gestures', () => {
    // Every static gesture must match ONLY itself and never cross-trigger any other static or dynamic gesture
    for (const expectedId of ALL_STATIC_GESTURE_IDS) {
      const lm = makeStaticGestureLandmarks(expectedId);
      const res = classifyLandmarks(lm);
      expect(res.gestureId).toBe(expectedId);

      for (const otherId of Object.keys(res.scores)) {
        if (otherId !== expectedId) {
          const otherThreshold = GESTURE_BY_ID[otherId]?.confidenceThreshold ?? 0.75;
          expect(
            res.scores[otherId],
            `Static gesture ${expectedId} leaked score onto ${otherId}`,
          ).toBeLessThan(otherThreshold);
        }
      }
    }

    // Dynamic-only gestures must score 0 on a single static frame (ZERO_TEMPORAL)
    const singleFrameOpen = makeOpenPalmLandmarks();
    const singleFrameRes = classifyLandmarks(singleFrameOpen);
    for (const dynId of [
      'raised_hand',
      'palm_flip_goodbye',
      'beckon_come',
      'index_circle',
      'swipe_up',
      'swipe_down',
      'palm_push',
      'emergency_sos',
    ]) {
      expect(singleFrameRes.scores[dynId]).toBe(0);
    }
  });
});
